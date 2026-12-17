const machineGrid = document.querySelector('#customer-machine-grid');
const machineMessage = document.querySelector('#customer-machine-message');
const bookingForm = document.querySelector('#booking-form');
const bookingModalElement = document.querySelector('#serviceBookingModal');
const bookingResult = document.querySelector('#booking-result');
const servicesContainer = document.querySelector('#booking-services');
const addonsContainer = document.querySelector('#booking-addons');
const queuePreview = document.querySelector('#booking-queue-preview');
const deliveryAddressField = document.querySelector('#delivery-address-field');
const deliveryParts = ['#delivery-barangay','#delivery-street','#delivery-house','#delivery-landmark'].map(selector=>document.querySelector(selector));
const bookingReview = document.querySelector('#booking-review');
const successMessage = document.querySelector('#booking-success-message');
const nextButton = document.querySelector('#booking-next');
const backButton = document.querySelector('#booking-back');
const submitButton = document.querySelector('#booking-submit');
const bookingActions = document.querySelector('[data-booking-actions]');
const bookingSteps = [...document.querySelectorAll('.booking-step')];

function path(url) { const parsed = new URL(url, window.location.href); return `${parsed.pathname}${parsed.search}`; }
const api = { machines:path(machineGrid.dataset.url), services:path(machineGrid.dataset.services), addons:path(machineGrid.dataset.addons), preview:path(machineGrid.dataset.preview), book:path(machineGrid.dataset.book) };
const bookingModal = window.bootstrap ? window.bootstrap.Modal.getOrCreateInstance(bookingModalElement) : null;
let currentStep = 1;
let services = [];
let addons = [];
let selectedServiceId = '';
const isMachinesPage = Boolean(document.querySelector('#machine-status'));

function escapeHtml(value) { const node = document.createElement('span'); node.textContent = String(value ?? ''); return node.innerHTML; }
function machineState(value) {
    const key = String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
    const states = {available:['Available','is-available'],'in use':['In use','is-in-use'],occupied:['In use','is-in-use'],running:['In use','is-in-use'],busy:['In use','is-in-use'],maintenance:['Maintenance','is-maintenance'],offline:['Offline','is-offline'],error:['Offline','is-offline']};
    return states[key] || ['Status unknown','is-unknown'];
}
function machinePhoto(picture) {
    const base=machineGrid.dataset.imageBase;const fallback=new URL('img/machine.png',base);
    try{const image=new URL(String(picture||'img/machine.png').replace(/^\/+/,''),base);return image.origin===fallback.origin?image.href:fallback.href;}catch{return fallback.href;}
}
function renderMachines(machines) {
    if(!machineGrid)return;
    if(!machines.length){machineGrid.innerHTML='<p class="customer-machine-message">No machines have been registered yet.</p>';return;}
    const fragment=document.createDocumentFragment();
    machines.forEach(machine=>{const [label,className]=machineState(machine.status);const card=document.createElement('article');card.className='customer-machine-item';const image=document.createElement('img');image.className='customer-machine-picture';image.src=machinePhoto(machine.picture);image.alt='';image.loading='lazy';const details=document.createElement('div');details.className='customer-machine-details';const name=document.createElement('strong');name.textContent=machine.machine_name||`Machine ${machine.machine_id}`;const type=document.createElement('span');type.className='customer-machine-type';type.textContent=machine.machine_type||'Laundry machine';const status=document.createElement('span');status.className=`customer-machine-pill ${className}`;const dot=document.createElement('i');dot.setAttribute('aria-hidden','true');status.append(dot,document.createTextNode(label));details.append(name,type,status);const reservations=Number(machine.reservation_count||0);if(reservations){const reserveLabel=document.createElement('small');reserveLabel.className='customer-machine-type';reserveLabel.textContent=`${reservations} reservation${reservations===1?'':'s'} in queue`;details.append(reserveLabel);}card.append(image,details);fragment.append(card);});
    machineGrid.replaceChildren(fragment);
}
async function refreshMachines(){
    try{const response=await fetch(api.machines,{cache:'no-store',headers:{Accept:'application/json'}});if(!response.ok)throw new Error();const machines=await response.json();if(!Array.isArray(machines))throw new Error();renderMachines(machines);if(machineMessage)machineMessage.textContent='Availability reflects the latest machine sensor and shop status.';}
    catch{}
    finally{if(isMachinesPage)window.setTimeout(refreshMachines,1000);}
}

function money(value){return `₱${Number(value||0).toFixed(2)}`;}
function renderServices(){
    servicesContainer.replaceChildren();
    if(!services.length){servicesContainer.innerHTML='<p class="text-body-secondary">No services are available right now.</p>';return;}
<<<<<<< HEAD
    services.forEach(service=>{
        const button=document.createElement('button');
        button.type='button';
        button.className='booking-service-card';
        button.dataset.serviceId=service.service_id;
        button.setAttribute('aria-pressed','false');
        const unit={per_kg:'per kg',per_5kg:'per 5 kg',per_7kg:'per 7 kg'}[service.pricing_unit]||service.pricing_unit;
        const duration=Number(service.estimated_time_minutes)>0?`<span class="booking-service-description">Estimated service time: ${Number(service.estimated_time_minutes)} minutes</span>`:'';
        button.innerHTML=`<span class="booking-service-check" aria-hidden="true"></span><strong>${escapeHtml(service.service_name)}</strong><span class="booking-service-description">${escapeHtml(service.description||'')}</span>${duration}<span class="booking-service-price">${money(service.price)} <small>${escapeHtml(unit)}</small></span>`;
        button.addEventListener('click',()=>{
            selectedServiceId=String(service.service_id);
            servicesContainer.querySelectorAll('.booking-service-card').forEach(card=>{
                const active=card===button;
                card.classList.toggle('is-selected',active);
                card.setAttribute('aria-pressed',active?'true':'false');
            });
            bookingResult.textContent='';
            bookingResult.classList.remove('is-error');
            queuePreview.textContent='Checking machine availability…';
            renderReview();
        });
        servicesContainer.append(button);
    });
=======
    services.forEach(service=>{const button=document.createElement('button');button.type='button';button.className='booking-service-card';button.dataset.serviceId=service.service_id;button.setAttribute('aria-pressed','false');const unit={per_kg:'per kg',per_5kg:'per 5 kg',per_7kg:'per 7 kg'}[service.pricing_unit]||service.pricing_unit;const duration=Number(service.estimated_time_minutes)>0?`<span class="booking-service-description">Estimated service time: ${Number(service.estimated_time_minutes)} minutes</span>`:'';button.innerHTML=`<span class="booking-service-check" aria-hidden="true"></span><strong>${escapeHtml(service.service_name)}</strong><span class="booking-service-description">${escapeHtml(service.description||'')}</span>${duration}<span class="booking-service-price">${money(service.price)} <small>${escapeHtml(unit)}</small></span>`;const pricingUnit = service.pricing_unit||'per kg'; let ratePerKg; if(pricingUnit=== 'per kg'){ ratePerKg = service.price; } else if(pricingUnit.includes('per 5')){ ratePerKg = service.price / 5; } else if(pricingUnit.includes('per 7')){ ratePerKg = service.price / 7; } else { ratePerKg = service.price; } servicePrices[String(service.service_id)] = { price: service.price, unit: service.pricing_unit, rate_per_kg: ratePerKg };servicesContainer.append(button);});
>>>>>>> 0b2b5a8d10f492146ed0afd94847f272a44947af
}
function renderAddons(){
    addonsContainer.replaceChildren();
    if(!addons.length){addonsContainer.innerHTML='<p class="text-body-secondary">No add-ons are available.</p>';return;}
    addons.forEach(addon=>{const label=document.createElement('label');label.className='booking-addon-card';label.innerHTML=`<input type="checkbox" name="addon_ids[]" value="${Number(addon.addon_id)}"><span><strong>${escapeHtml(addon.addon_name)}</strong><small>${money(addon.price)}</small></span>`;addonsContainer.append(label);});
}
function selectedService(){return services.find(service=>String(service.service_id)===selectedServiceId);}
function selectedAddons(){const ids=new Set([...addonsContainer.querySelectorAll('input:checked')].map(input=>Number(input.value)));return addons.filter(addon=>ids.has(Number(addon.addon_id)));}
<<<<<<< HEAD

function priceBreakdown(){
    const service=selectedService();
    if(!service)return null;
    const weightInput=document.querySelector('#sched-weight');
    const weight=Math.max(0,parseFloat(weightInput?.value||'0')||0);
    const rawPrice=Number(service.price)||0;
    let basePrice=0;
    let formula='';
    if(service.pricing_unit==='per_5kg'||service.pricing_unit==='per_7kg'){
        const kilos=service.pricing_unit==='per_5kg'?5:7;
        const packs=weight>0?Math.ceil(weight/kilos):0;
        basePrice=packs*rawPrice;
        formula=`${packs} × ${money(rawPrice)} per ${kilos} kg`;
    }else{
        basePrice=weight*rawPrice;
        formula=`${weight} kg × ${money(rawPrice)}/kg`;
    }
    const chosen=selectedAddons();
    const addonTotal=chosen.reduce((sum,addon)=>sum+(Number(addon.price)||0),0);
    return {service,weight,basePrice,addonTotal,total:basePrice+addonTotal,formula,addons:chosen};
=======
function computeServicePrice(){const service=selectedService();if(!service||!servicePrices[String(service.service_id)]){bookingReview.innerHTML='<p class="text-danger">Service price could not be computed.</p>';return 0;}const weightInput=document.querySelector('#sched-weight');const weight=parseFloat(weightInput?.value||'0')||0;const rate=servicePrices[String(service.service_id)].rate_per_kg;const basePrice=Number(rate*weight).toFixed(2);const addons=selectedAddons();let addonTotal=0;addons.forEach(a=>{addonTotal+=Number(a.price);});const total=Number(basePrice)+addonTotal;bookingReview.innerHTML=`<p><strong>Base Price (${service.service_name}):</strong> ₱${basePrice} (${weight} kg × ₱${rate}/kg)</p>${addons.length?`<p><strong>Add-ons:</strong> ₱${addonTotal.toFixed(2)}</p>`:''}${total>0?`<p><strong>Total:</strong> ₱${total.toFixed(2)}</p>`:''}`;return total;}
function requirements(service){const name=String(service?.service_name||'').toLowerCase();return {washer:name.includes('wash'),dryer:name.includes('dry'),folding:name.includes('fold')};
>>>>>>> 0b2b5a8d10f492146ed0afd94847f272a44947af
}
function renderReview(){
    const breakdown=priceBreakdown();
    const service=selectedService();
    const method=bookingForm.querySelector('[name="delivery_method"]:checked')?.value||'Pickup';
    const dateValue=document.querySelector('#sched-date')?.value||'';
    const timeLabel=savedTime?formatDisplay(savedTime):'';
    const lines=[];
    if(service){
        lines.push(`<p><strong>Service:</strong> ${escapeHtml(service.service_name)}</p>`);
    }
    if(breakdown&&breakdown.addons.length){
        lines.push(`<p><strong>Add-ons:</strong> ${breakdown.addons.map(item=>`${escapeHtml(item.addon_name)} (${money(item.price)})`).join(', ')}</p>`);
    }
    lines.push(`<p><strong>Fulfillment:</strong> ${method==='Delivery'?'Delivery':'Pickup'}</p>`);
    if(method==='Delivery')lines.push(`<p><strong>Address:</strong> ${escapeHtml(addressValue())}</p>`);
    if(dateValue)lines.push(`<p><strong>Preferred schedule:</strong> ${escapeHtml(dateValue)}${timeLabel?' at '+escapeHtml(timeLabel):''}</p>`);
    if(breakdown){
        lines.push(`<p><strong>Estimated base price:</strong> ${money(breakdown.basePrice)} <small class="text-body-secondary">(${escapeHtml(breakdown.formula)})</small></p>`);
        if(breakdown.addonTotal>0)lines.push(`<p><strong>Add-ons:</strong> ${money(breakdown.addonTotal)}</p>`);
        if(breakdown.weight>0)lines.push(`<p><strong>Estimated total:</strong> ${money(breakdown.total)}</p>`);
        else lines.push('<p class="booking-review-note">Enter the weight in kilograms above to auto-compute the price.</p>');
    }
    lines.push('<p class="booking-review-note">Final weight and amount will be confirmed onsite when staff weighs your laundry.</p>');
    bookingReview.innerHTML=lines.join('');
}
function requirements(service){const name=String(service?.service_name||'').toLowerCase();return {washer:name.includes('wash'),dryer:name.includes('dry'),folding:name.includes('fold')};}

async function loadQueuePreview(){
    const query=`${api.preview}&service_id=${encodeURIComponent(selectedServiceId)}`;queuePreview.textContent='Checking washer/dryer availability…';
    try{const response=await fetch(query,{cache:'no-store',headers:{Accept:'application/json'}});const data=await response.json();if(!response.ok||!data.success)throw new Error(data.message||'Availability could not be checked.');
        queuePreview.innerHTML=data.available?`<strong>Your reservation will be #${Number(data.queue_position)} for ${escapeHtml(data.machine_name||'a washer/dryer machine')}.</strong><p>There ${Number(data.queue_ahead)===1?'is 1 booking':'are '+Number(data.queue_ahead)+' bookings'} ahead in that machine’s queue. It stays available until staff starts its cycle.</p>`:`<strong>All washer/dryer machines are in maintenance.</strong><p>Your booking will wait for a machine reservation until staff makes a machine available.</p>`;
    }catch{queuePreview.innerHTML='<strong>We’ll check the queue when you place your booking.</strong><p>Your booking will remain pending until staff weighs your laundry and confirms the price.</p>';}
}
function addressValue(){return deliveryParts.map(input=>input?.value.trim()||'').filter(Boolean).join(', ');}

async function loadCatalog(){
    try{const [serviceResponse,addonResponse]=await Promise.all([fetch(api.services,{headers:{Accept:'application/json'}}),fetch(api.addons,{headers:{Accept:'application/json'}})]);if(!serviceResponse.ok||!addonResponse.ok)throw new Error();services=await serviceResponse.json();addons=await addonResponse.json();if(!Array.isArray(services)||!Array.isArray(addons))throw new Error();renderServices();renderAddons();}
    catch{servicesContainer.innerHTML='<p class="text-danger">Services could not be loaded. Close and reopen this window to try again.</p>';addonsContainer.innerHTML='<p class="text-body-secondary">Add-ons could not be loaded.</p>';}
}

<<<<<<< HEAD
function setStep(step){
    currentStep=step;
    bookingSteps.forEach(section=>{section.hidden=Number(section.dataset.step)!==step;});
    backButton.hidden=step<=1||step>=4;
    nextButton.hidden=step>=3;
    submitButton.hidden=step!==3;
    if(bookingActions)bookingActions.hidden=step===4;
    if(step===3)renderReview();
    if(step<4){bookingResult.textContent='';bookingResult.classList.remove('is-error');}
    const modalBody=bookingModalElement.querySelector('.modal-body');
    if(modalBody)modalBody.scrollTop=0;
=======
nextButton.addEventListener('click',async()=>{
    if(currentStep===1){if(!selectedServiceId){bookingResult.textContent='Choose a service to continue.';bookingResult.classList.add('is-error');return;}await loadQueuePreview();setStep(2);return;}
    if(currentStep===2){const service=selectedService();const req=requirements(service);const labels=[req.washer?'washer':null,req.dryer?'dryer':null].filter(Boolean);queuePreview.dataset.requirementsLabel=labels.join(' and ')||'machine';updateReview();setStep(3);return;}
});
backButton.addEventListener('click',()=>setStep(currentStep-1));
bookingForm.querySelectorAll('[name="delivery_method"]').forEach(input=>input.addEventListener('change',()=>{const delivery=input.value==='Delivery'&&input.checked;deliveryAddressField.hidden=!delivery;deliveryParts.forEach((field,index)=>{if(field)field.required=delivery&&index<2;});updateReview();}));
deliveryParts.forEach(input=>input?.addEventListener('input',updateReview));
const weightInput = document.querySelector('#sched-weight');
if (weightInput) { weightInput.addEventListener('input', computeServicePrice); }
addonsContainer.addEventListener('change',updateReview);
bookingForm.addEventListener('submit',async event=>{
    event.preventDefault();if(currentStep!==3)return;const method=bookingForm.querySelector('[name="delivery_method"]:checked')?.value||'Pickup';if(method==='Delivery'&&deliveryParts.slice(0,2).some(input=>!input?.value.trim())){bookingResult.textContent='Enter the barangay and street.';bookingResult.classList.add('is-error');deliveryParts.slice(0,2).find(input=>!input?.value.trim())?.focus();return;}
    submitButton.disabled=true;bookingResult.textContent='Placing your pending booking…';
    try{const data=new FormData();data.set('csrf_token',bookingForm.dataset.csrf);data.set('service_id',selectedServiceId);data.set('delivery_method',method);data.set('delivery_address',method==='Delivery'?addressValue():'');data.set('customer_request',bookingForm.querySelector('#booking-request')?.value||'');data.set('sched_date',document.querySelector('#sched-date')?.value||'');data.set('sched_time',document.querySelector('#sched-time')?.value||'');[...addonsContainer.querySelectorAll('input:checked')].forEach(input=>data.append('addon_ids[]',input.value));const response=await fetch(api.book,{method:'POST',body:data,credentials:'same-origin',headers:{Accept:'application/json'}});const result=await response.json();if(!response.ok||!result.success)throw new Error(result.message||'Your booking could not be placed.');successMessage.textContent=`Tracking number ${result.tracking_no}. ${result.message}`;setStep(4);}
    catch(error){bookingResult.textContent=error.message||'Your booking could not be placed. Please try again.';bookingResult.classList.add('is-error');}
    finally{submitButton.disabled=false;}
});
bookingModalElement.addEventListener('hidden.bs.modal',()=>{bookingForm.reset();selectedServiceId='';servicesContainer.querySelectorAll('.booking-service-card').forEach(card=>{card.classList.remove('is-selected');card.setAttribute('aria-pressed','false');});deliveryAddressField.hidden=true;deliveryParts.forEach(field=>{if(field)field.required=false;});setStep(1);});

// Custom time picker logic
const timePickerTrigger = document.querySelector('#time-picker-trigger');
const timePopover = document.querySelector('#time-popover');
const hourSelect = document.querySelector('#hour-select');
const minuteSelect = document.querySelector('#minute-select');
const ampmSelect = document.querySelector('#ampm-select');
const displayTime = document.querySelector('#display-time');
const timeOk = document.querySelector('#time-ok');
const timeCancel = document.querySelector('#time-cancel');

function populateHourSelect() {
    hourSelect.innerHTML = '';
    for (let h = 1; h <= 12; h++) {
        const option = document.createElement('div');
        option.className = 'time-option';
        option.textContent = h.toString().padStart(2, '0');
        option.dataset.value = h;
        option.addEventListener('click', () => selectTimeComponent('hour', h));
        hourSelect.appendChild(option);
    }
    const defaultHour = new Date().getHours() % 12 || 12;
    selectTimeComponent('hour', defaultHour);
>>>>>>> 0b2b5a8d10f492146ed0afd94847f272a44947af
}

/* ---------- Custom time picker ---------- */
const timePickerTrigger=document.querySelector('#time-picker-trigger');
const timePopover=document.querySelector('#time-popover');
const hourSelect=document.querySelector('#hour-select');
const minuteSelect=document.querySelector('#minute-select');
const ampmSelect=document.querySelector('#ampm-select');
const displayTime=document.querySelector('#display-time');
const schedTimeInput=document.querySelector('#sched-time');
const timeOk=document.querySelector('#time-ok');
const timeCancel=document.querySelector('#time-cancel');
let savedTime=null;
let pendingTime=null;

<<<<<<< HEAD
function pad(value){return String(value).padStart(2,'0');}
function localDateString(date){return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;}
function to12Hour(hour24){hour24=((Number(hour24)%24)+24)%24;return {hour12:hour24%12||12,ampm:hour24>=12?'PM':'AM'};}
function formatDisplay(time){return `${pad(time.hour12)}:${pad(time.minute)} ${time.ampm}`;}
function timeToMinutes(time){return (time.ampm==='PM'?(time.hour12%12)+12:time.hour12%12)*60+time.minute;}

function buildTimeColumn(container,values,component,selectedValue,formatter){
    container.replaceChildren();
    values.forEach(value=>{
        const option=document.createElement('div');
        option.className='time-option'+(String(value)===String(selectedValue)?' is-selected':'');
        option.textContent=formatter?formatter(value):pad(value);
        option.dataset.value=String(value);
        option.setAttribute('role','option');
        option.setAttribute('aria-selected',String(value)===String(selectedValue)?'true':'false');
        option.addEventListener('click',()=>selectTimeComponent(component,value));
        container.appendChild(option);
    });
}
function renderTimeColumns(){
    if(!pendingTime)return;
    const hours=Array.from({length:12},(_,index)=>index+1);
    const minutes=Array.from({length:60},(_,index)=>index);
    buildTimeColumn(hourSelect,hours,'hour',pendingTime.hour12);
    buildTimeColumn(minuteSelect,minutes,'minute',pendingTime.minute);
    buildTimeColumn(ampmSelect,['AM','PM'],'ampm',pendingTime.ampm);
}
function selectTimeComponent(component,value){
    if(!pendingTime)return;
    if(component==='hour')pendingTime.hour12=Number(value);
    else if(component==='minute')pendingTime.minute=Number(value);
    else if(component==='ampm')pendingTime.ampm=String(value);
    const containers={hour:hourSelect,minute:minuteSelect,ampm:ampmSelect};
    containers[component]?.querySelectorAll('.time-option').forEach(el=>{
        const active=el.dataset.value===String(value);
        el.classList.toggle('is-selected',active);
        el.setAttribute('aria-selected',active?'true':'false');
=======
function populateAMPMSelect() {
    ampmSelect.innerHTML = '';
    const options = ['AM', 'PM'];
    options.forEach((ampm, index) => {
        const option = document.createElement('div');
        option.className = 'time-option ' + (index === 0 ? 'is-selected' : '');
        option.textContent = ampm;
        option.dataset.value = ampm;
        option.addEventListener('click', () => selectTimeComponent('ampm', ampm));
        ampmSelect.appendChild(option);
>>>>>>> 0b2b5a8d10f492146ed0afd94847f272a44947af
    });
}

function positionTimePopover(){
    if(!timePopover||!timePickerTrigger)return;
    const rect=timePickerTrigger.getBoundingClientRect();
    const width=timePopover.offsetWidth||300;
    const height=timePopover.offsetHeight||320;
    let left=rect.left;
    if(left+width>window.innerWidth-12)left=Math.max(12,window.innerWidth-width-12);
    let top=rect.bottom+6;
    if(top+height>window.innerHeight-12)top=Math.max(12,rect.top-height-6);
    timePopover.style.left=`${left}px`;
    timePopover.style.top=`${top}px`;
}
function defaultPendingTime(){
    if(savedTime)return {...savedTime};
    const base=new Date(Date.now()+30*60000);
    base.setSeconds(0,0);
    base.setMinutes(Math.ceil(base.getMinutes()/5)*5);
    return {...to12Hour(base.getHours()),minute:base.getMinutes()};
}
function openTimePicker(){
    if(!timePopover)return;
    pendingTime=defaultPendingTime();
    timePopover.style.display='block';
    timePickerTrigger.setAttribute('aria-expanded','true');
    renderTimeColumns();
    positionTimePopover();
}
function hideTimePopover(){
    if(!timePopover)return;
    timePopover.style.display='none';
    timePickerTrigger.setAttribute('aria-expanded','false');
    pendingTime=null;
}
function closeTimePicker(){hideTimePopover();}
function updateTimeDisplay(){displayTime.textContent=savedTime?formatDisplay(savedTime):'Select time';}

function validateSelectedTime(dateValue,time){
    if(!dateValue)return 'Please select a preferred date first.';
    const now=new Date();
    const today=localDateString(now);
    if(dateValue<today)return 'Please select today or a future date.';
    if(dateValue===today){
        const nowMinutes=now.getHours()*60+now.getMinutes();
        if(timeToMinutes(time)<nowMinutes)return 'Cannot select a time that has already passed. Please select a future time.';
    }
    return null;
}
function commitTime(){
    if(!pendingTime)return;
    const dateValue=document.querySelector('#sched-date')?.value||'';
    const error=validateSelectedTime(dateValue,{...pendingTime});
    if(error){alert(error);return;}
    const hour24=(pendingTime.ampm==='PM'?(pendingTime.hour12%12)+12:pendingTime.hour12%12);
    savedTime={...pendingTime};
    if(schedTimeInput)schedTimeInput.value=`${pad(hour24)}:${pad(savedTime.minute)}`;
    updateTimeDisplay();
    hideTimePopover();
    renderReview();
}

if(timePickerTrigger&&timePopover){
    timePickerTrigger.addEventListener('click',event=>{
        event.stopPropagation();
        if(timePopover.style.display==='block')hideTimePopover();
        else openTimePicker();
    });
    timePopover.addEventListener('click',event=>event.stopPropagation());
    timeOk?.addEventListener('click',event=>{event.stopPropagation();commitTime();});
    timeCancel?.addEventListener('click',event=>{event.stopPropagation();hideTimePopover();updateTimeDisplay();});
    document.addEventListener('click',event=>{
        if(timePopover.style.display!=='block')return;
        if(!timePopover.contains(event.target)&&!timePickerTrigger.contains(event.target))hideTimePopover();
    });
    document.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&timePopover.style.display==='block'){hideTimePopover();updateTimeDisplay();}
    });
    window.addEventListener('resize',()=>{if(timePopover.style.display==='block')positionTimePopover();});
    const modalBody=bookingModalElement?.querySelector('.modal-body');
    modalBody?.addEventListener('scroll',()=>{if(timePopover.style.display==='block')positionTimePopover();},true);
}

/* ---------- Navigation & form flow ---------- */
nextButton?.addEventListener('click',async()=>{
    if(currentStep===1){
        if(!selectedServiceId){bookingResult.textContent='Choose a service to continue.';bookingResult.classList.add('is-error');return;}
        await loadQueuePreview();
        setStep(2);
        return;
    }
    if(currentStep===2){
        const service=selectedService();
        const req=requirements(service);
        const labels=[req.washer?'washer':null,req.dryer?'dryer':null].filter(Boolean);
        queuePreview.dataset.requirementsLabel=labels.join(' and ')||'machine';
        setStep(3);
        return;
    }
});
backButton?.addEventListener('click',()=>setStep(Math.max(1,currentStep-1)));
bookingForm?.querySelectorAll('[name="delivery_method"]')?.forEach(input=>input.addEventListener('change',()=>{
    const delivery=input.value==='Delivery'&&input.checked;
    deliveryAddressField.hidden=!delivery;
    deliveryParts.forEach((field,index)=>{if(field)field.required=delivery&&index<2;});
    renderReview();
}));
deliveryParts.forEach(input=>input?.addEventListener('input',renderReview));
document.querySelector('#sched-weight')?.addEventListener('input',renderReview);
document.querySelector('#sched-date')?.addEventListener('change',renderReview);
addonsContainer?.addEventListener('change',renderReview);

bookingForm?.addEventListener('submit',async event=>{
    event.preventDefault();
    if(currentStep!==3)return;
    const method=bookingForm.querySelector('[name="delivery_method"]:checked')?.value||'Pickup';
    if(method==='Delivery'&&deliveryParts.slice(0,2).some(input=>!input?.value.trim())){
        bookingResult.textContent='Enter the barangay and street.';
        bookingResult.classList.add('is-error');
        deliveryParts.slice(0,2).find(input=>!input?.value.trim())?.focus();
        return;
    }
    const dateValue=document.querySelector('#sched-date')?.value||'';
    if(!dateValue){bookingResult.textContent='Choose a preferred date.';bookingResult.classList.add('is-error');return;}
    if(!savedTime||!schedTimeInput?.value){bookingResult.textContent='Choose a preferred time using the time picker.';bookingResult.classList.add('is-error');openTimePicker();return;}
    const timeError=validateSelectedTime(dateValue,savedTime);
    if(timeError){bookingResult.textContent=timeError;bookingResult.classList.add('is-error');return;}

    submitButton.disabled=true;
    bookingResult.textContent='Placing your pending booking…';
    bookingResult.classList.remove('is-error');
    try{
        const data=new FormData();
        data.set('csrf_token',bookingForm.dataset.csrf);
        data.set('service_id',selectedServiceId);
        data.set('delivery_method',method);
        data.set('delivery_address',method==='Delivery'?addressValue():'');
        data.set('customer_request',bookingForm.querySelector('#booking-request')?.value||'');
        data.set('sched_date',dateValue);
        data.set('sched_time',schedTimeInput.value);
        const weightValue=document.querySelector('#sched-weight')?.value||'';
        if(weightValue!=='')data.set('sched_weight',weightValue);
        [...addonsContainer.querySelectorAll('input:checked')].forEach(input=>data.append('addon_ids[]',input.value));
        const response=await fetch(api.book,{method:'POST',body:data,credentials:'same-origin',headers:{Accept:'application/json'}});
        const result=await response.json();
        if(!response.ok||!result.success)throw new Error(result.message||'Your booking could not be placed.');
        successMessage.textContent=`Tracking number ${result.tracking_no}. ${result.message}`;
        setStep(4);
    }catch(error){
        bookingResult.textContent=error.message||'Your booking could not be placed. Please try again.';
        bookingResult.classList.add('is-error');
    }finally{submitButton.disabled=false;}
});

bookingModalElement?.addEventListener('hidden.bs.modal',()=>{
    bookingForm?.reset();
    selectedServiceId='';
    savedTime=null;
    if(schedTimeInput)schedTimeInput.value='';
    updateTimeDisplay();
    hideTimePopover();
    servicesContainer?.querySelectorAll('.booking-service-card')?.forEach(card=>{card.classList.remove('is-selected');card.setAttribute('aria-pressed','false');});
    if(deliveryAddressField)deliveryAddressField.hidden=true;
    deliveryParts.forEach(field=>{if(field)field.required=false;});
    bookingReview.innerHTML='';
    queuePreview.textContent='Checking machine availability…';
    setStep(1);
});

/* ---------- Initialise ---------- */
if(bookingForm){
    if(submitButton)submitButton.hidden=true;
    if(bookingActions)bookingActions.hidden=false;
    updateTimeDisplay();
    loadCatalog();
}
if(isMachinesPage)refreshMachines();
