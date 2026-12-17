-- Run once against lavadera_db to enable service-first booking and onsite order tracking.
ALTER TABLE laundry_orders
    MODIFY weight_load DECIMAL(8,2) NULL,
    MODIFY total_price DECIMAL(10,2) NULL,
    ADD COLUMN IF NOT EXISTS delivery_method ENUM('Pickup','Delivery') NOT NULL DEFAULT 'Pickup' AFTER order_status,
    ADD COLUMN IF NOT EXISTS delivery_address TEXT NULL AFTER delivery_method,
    ADD COLUMN IF NOT EXISTS washer_machine_id INT(11) NULL AFTER delivery_address,
    ADD COLUMN IF NOT EXISTS dryer_machine_id INT(11) NULL AFTER washer_machine_id,
    ADD COLUMN IF NOT EXISTS needs_washer TINYINT(1) NOT NULL DEFAULT 1 AFTER dryer_machine_id,
    ADD COLUMN IF NOT EXISTS needs_dryer TINYINT(1) NOT NULL DEFAULT 1 AFTER needs_washer,
    ADD COLUMN IF NOT EXISTS needs_folding TINYINT(1) NOT NULL DEFAULT 0 AFTER needs_dryer,
    ADD COLUMN IF NOT EXISTS queue_lane VARCHAR(32) NULL AFTER needs_folding,
    ADD COLUMN IF NOT EXISTS queue_position INT(11) NULL AFTER queue_lane,
    ADD COLUMN IF NOT EXISTS confirmed_at DATETIME NULL AFTER queue_position,
    ADD COLUMN IF NOT EXISTS customer_request VARCHAR(500) NULL,
    ADD COLUMN IF NOT EXISTS feedback_rating TINYINT UNSIGNED NULL,
    ADD COLUMN IF NOT EXISTS feedback_comment VARCHAR(300) NULL,
    ADD COLUMN IF NOT EXISTS feedback_at DATETIME NULL,
    ADD COLUMN IF NOT EXISTS feedback_prompt_dismissed_at DATETIME NULL,
    ADD KEY IF NOT EXISTS idx_laundry_orders_queue (order_status, queue_lane, queue_position, created_at),
    ADD KEY IF NOT EXISTS idx_laundry_orders_washer (washer_machine_id),
    ADD KEY IF NOT EXISTS idx_laundry_orders_dryer (dryer_machine_id);

ALTER TABLE washing_machines
    ADD COLUMN IF NOT EXISTS sensor_last_seen_at DATETIME NULL,
    ADD COLUMN IF NOT EXISTS sensor_vibration_active TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS cycle_started_at DATETIME NULL,
    ADD COLUMN IF NOT EXISTS cycle_finished_at DATETIME NULL,
    ADD COLUMN IF NOT EXISTS estimated_cycle_minutes SMALLINT UNSIGNED NULL;

-- Idempotent service seeding: INSERT ... ON DUPLICATE KEY UPDATE so repeated deploys are safe.
INSERT INTO services (service_id, service_name, laundry_category, price, pricing_unit, description, is_active, estimated_time_minutes)
VALUES
    (1, 'Wash, Dry and Fold', 'clothes_pillowcases', 190.00, 'per_7kg', 'Clothes and thin pillowcases', 1, NULL),
    (2, 'Wash, Dry and Fold', 'blankets_comforters_bedcovers', 190.00, 'per_5kg', 'Blankets, comforters, and thin bed covers', 1, NULL),
    (3, 'Wash and Dry', 'clothes_pillowcases', 160.00, 'per_7kg', 'Clothes and thin pillowcases', 1, NULL),
    (4, 'Wash and Dry', 'blankets_comforters_bedcovers', 160.00, 'per_5kg', 'Blankets, comforters, and thin bed covers', 1, NULL),
    (5, 'Dry Only', NULL, 25.00, 'per_kg', 'Clothes, pillowcases, blankets, and bed covers', 1, NULL)
ON DUPLICATE KEY UPDATE
    price = VALUES(price),
    pricing_unit = VALUES(pricing_unit),
    description = VALUES(description),
    is_active = VALUES(is_active),
    estimated_time_minutes = VALUES(estimated_time_minutes);

-- Idempotent add-on seeding. Extra Dry, Extra Ariel, Extra Downy are active.
-- The manual Pickup and Delivery add-on (addon_id 4) is set to inactive
-- so it won't double-charge with the automatic +₱30 Delivery fee in confirm-weight.
INSERT INTO service_addons (addon_id, addon_name, price, is_active)
VALUES
    (1, 'Extra Dry', 25.00, 1),
    (2, 'Extra Ariel', 20.00, 1),
    (3, 'Extra Downy', 20.00, 1),
    (4, 'Pickup and Delivery', 30.00, 0)
ON DUPLICATE KEY UPDATE
    price = VALUES(price),
    is_active = VALUES(is_active);

-- Synchronise physical units across all machines.
UPDATE washing_machines SET machine_type='Washer/Dryer';

-- Pull service metadata into existing orders so the new price/unit columns are populated.
UPDATE laundry_orders o
JOIN services s ON s.service_id=o.service_id
LEFT JOIN washing_machines m ON m.machine_id=o.machine_id
SET o.needs_washer=CASE WHEN LOWER(s.service_name) LIKE '%wash%' THEN 1 ELSE 0 END,
    o.needs_dryer=CASE WHEN LOWER(s.service_name) LIKE '%dry%' THEN 1 ELSE 0 END,
    o.needs_folding=CASE WHEN LOWER(s.service_name) LIKE '%fold%' THEN 1 ELSE 0 END,
    o.washer_machine_id=CASE WHEN LOWER(s.service_name) LIKE '%wash%' THEN o.machine_id ELSE NULL END,
    o.dryer_machine_id=CASE WHEN LOWER(s.service_name) LIKE '%dry%' THEN o.machine_id ELSE NULL END;

-- All physical units can now perform both washing and drying.
UPDATE washing_machines SET machine_type='Washer/Dryer';

-- Keep one physical machine assigned through both processing stages.
UPDATE laundry_orders SET dryer_machine_id=washer_machine_id
WHERE needs_washer=1 AND needs_dryer=1 AND washer_machine_id IS NOT NULL;
UPDATE laundry_orders SET machine_id=COALESCE(washer_machine_id,dryer_machine_id)
WHERE washer_machine_id IS NOT NULL OR dryer_machine_id IS NOT NULL;

-- Initialise queue lanes.
UPDATE laundry_orders SET queue_lane='Machine'
WHERE queue_position IS NOT NULL;
UPDATE laundry_orders SET queue_lane=CONCAT('Machine:',machine_id)
WHERE machine_id IS NOT NULL AND order_status NOT IN ('Completed','Cancelled');

-- Assign queue positions by created_at ordering per machine.
CREATE TEMPORARY TABLE IF NOT EXISTS queue_rank
SELECT order_id, ROW_NUMBER() OVER (PARTITION BY machine_id ORDER BY created_at,order_id) queue_rank
FROM laundry_orders
WHERE machine_id IS NOT NULL AND order_status NOT IN ('Completed','Cancelled');

UPDATE laundry_orders o
JOIN queue_rank r ON r.order_id=o.order_id
SET o.queue_position=r.queue_rank;

UPDATE washing_machines m
SET m.status='Available',m.cycle_started_at=NULL,m.cycle_finished_at=NULL
WHERE m.status='In Use' AND NOT EXISTS (
    SELECT 1 FROM laundry_orders o
    WHERE o.machine_id=m.machine_id AND o.order_status IN ('Washing','Drying')
);