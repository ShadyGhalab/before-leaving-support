/* Progressive enhancement only: all public content is readable without JavaScript. */
(() => {
    'use strict';
    const nav = document.getElementById('siteNav');
    const menuButton = document.getElementById('menuButton');
    const navLinks = document.getElementById('navLinks');
    if (nav && menuButton && navLinks) {
        const mobile = window.matchMedia('(max-width: 860px)');
        if (document.getElementById('try-readykin') && !navLinks.querySelector('a[href="#try-readykin"]')) {
            const shortcut = document.createElement('a');
            shortcut.href = '#try-readykin';
            shortcut.textContent = 'Try a sample';
            navLinks.prepend(shortcut);
        }
        let open = false;
        const renderMenu = () => {
            navLinks.hidden = mobile.matches && !open;
            navLinks.classList.toggle('open', mobile.matches && open);
            menuButton.setAttribute('aria-expanded', String(mobile.matches && open));
            menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        };
        const closeMenu = (restoreFocus = false) => {
            open = false;
            renderMenu();
            if (restoreFocus) menuButton.focus();
        };
        menuButton.addEventListener('click', () => { open = !open; renderMenu(); });
        navLinks.addEventListener('click', (event) => {
            if (!mobile.matches || !open || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
            if (!(anchor instanceof HTMLAnchorElement)) return;
            let target = null;
            try {
                const url = new URL(anchor.href), current = new URL(window.location.href);
                if (url.origin === current.origin && url.pathname === current.pathname && url.search === current.search && url.hash) target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
            } catch {}
            closeMenu(!target && navLinks.contains(document.activeElement));
            if (target) {
                if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex','-1');
                target.focus({preventScroll:true});
            }
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && open) closeMenu(true);
        });
        document.addEventListener('click', (event) => {
            if (open && event.target instanceof Node && !nav.contains(event.target)) closeMenu();
        });
        const onViewportChange = () => {
            const focusWasInMenu = navLinks.contains(document.activeElement), onToggle = document.activeElement === menuButton;
            closeMenu(mobile.matches && focusWasInMenu);
            if (!mobile.matches && onToggle) navLinks.querySelector('a[href]')?.focus({preventScroll:true});
        };
        if (mobile.addEventListener) mobile.addEventListener('change', onViewportChange);
        else mobile.addListener(onViewportChange);
        renderMenu();
        document.body.classList.add('js-enhanced');
        const measureNav = () => {
            const top = Math.max(0, Number.parseFloat(window.getComputedStyle(nav).top)||0);
            document.documentElement.style.setProperty('--website-nav-offset', Math.ceil(nav.getBoundingClientRect().height+top+12)+'px');
            document.documentElement.classList.add('website-nav-measured');
        };
        if (typeof ResizeObserver !== 'undefined') new ResizeObserver(measureNav).observe(nav);
        window.addEventListener('resize',measureNav,{passive:true});
        measureNav();
        let navFrame=0, previousScrolled=null;
        const updateNav=()=>{
            navFrame=0;
            const scrolled=window.scrollY>18;
            if(scrolled!==previousScrolled){nav.classList.toggle('scrolled',scrolled);previousScrolled=scrolled;}
        };
        updateNav();
        window.addEventListener('scroll',()=>{if(!navFrame)navFrame=window.requestAnimationFrame(updateNav);},{passive:true});
    }
    // The source CSS reveal treatment is intentionally overridden: no JS-dependent hidden text.
    document.querySelectorAll('.reveal').forEach(element => element.classList.add('visible'));
    const track = document.getElementById('storyTrack');
    const prev = document.getElementById('storyPrev');
    const next = document.getElementById('storyNext');
    if (track && prev && next) {
        let storyFrame=0;
        const updateControls = () => {
            storyFrame=0;
            const left=track.scrollLeft, remaining=track.scrollWidth-track.clientWidth-left;
            const atStart=left<=2, atEnd=remaining<=2;
            prev.setAttribute('aria-disabled',String(atStart));
            next.setAttribute('aria-disabled',String(atEnd));
        };
        const scheduleControls=()=>{if(!storyFrame)storyFrame=window.requestAnimationFrame(updateControls);};
        const distance = () => {
            const cards = track.querySelectorAll('.story-card');
            return cards.length > 1
                ? Math.abs(cards[1].offsetLeft - cards[0].offsetLeft)
                : track.clientWidth;
        };
        const scroll = (direction) => track.scrollBy({
            left: direction * distance(),
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        });
        prev.disabled=next.disabled=false;
        prev.addEventListener('click', () => {if(prev.getAttribute('aria-disabled')!=='true')scroll(-1);});
        next.addEventListener('click', () => {if(next.getAttribute('aria-disabled')!=='true')scroll(1);});
        track.addEventListener('scroll', scheduleControls, { passive: true });
        window.addEventListener('resize', scheduleControls, { passive: true });
        if (typeof ResizeObserver !== 'undefined') {
            const observer = new ResizeObserver(scheduleControls);
            observer.observe(track);
        }
        updateControls();
    }
})();

/* Local sample checklist — no network calls or persistent state. */
(() => {
    'use strict';
    const root = document.getElementById('try-readykin');
    if (!root) return;
    const scenario = root.querySelector('#ready-demo-scenario'), list = root.querySelector('#ready-demo-list'), progress = root.querySelector('#ready-demo-progress'), count = root.querySelector('[data-ready-count]'), status = root.querySelector('.ready-demo-status');
    const examples = {"weekend":["Travel documents if needed","Phone and charger","Weather-appropriate clothes","Toiletries","Check the departure time"],"work":["Keys and wallet","Phone and charger","Work laptop","Lunch or water bottle","Check your first appointment"],"pet":["Food and water","Lead or carrier","Waste bags","Medication if prescribed","Confirm the care schedule"],"camping":["Tent and sleeping gear","Water and meals","Weather-appropriate layers","Torch and spare power","Check campsite rules"],"gym":["Training clothes and shoes","Water bottle","Towel","Locker essentials","Check the planned workout"],"home":["Shopping list","Reusable bags","Keys and wallet","Check opening hours","Plan the route"]};
    const result = root.querySelector('.ready-demo-result'), copyStatus = root.querySelector('.ready-copy-status'), fallback = root.querySelector('.ready-copy-fallback');
    const nextGuide=document.createElement('a');
    nextGuide.className='ready-next-guide';
    const guideRoutes={
        weekend:['Explore trip packing lists','/packing-list-app/'],
        work:['Explore location reminders','/location-reminders/'],
        pet:['Explore everyday reminders and care features','/features/'],
        camping:['Explore weather-aware packing ideas','/weather-packing-list/'],
        gym:['Explore Apple Watch reminders','/apple-watch-reminders/'],
        home:['Explore leaving-home checklists','/before-leaving-checklist/']
    };
    result.append(nextGuide);

    // Keep example checklist states in memory only, never in browser storage.
    const sessionPlans = Object.create(null);
    const planSummary = document.createElement('p');
    planSummary.setAttribute('aria-live','polite');
    progress.after(planSummary);
    const resetAll = document.createElement('button');
    resetAll.type='button';resetAll.className='ready-demo-reset';resetAll.textContent='Reset all sample plans';
    root.querySelector('.ready-demo-tools').append(resetAll);
    const planBoard=document.createElement('section'), boardHeading=document.createElement('h3'), boardNote=document.createElement('p'), planGrid=document.createElement('div');
    planBoard.className='ready-plan-board';boardHeading.textContent='Your preparation dashboard';boardNote.textContent='Choose another sample plan to continue. Your checklist progress stays in this open page only.';
    planGrid.className='ready-plan-grid';planBoard.append(boardHeading,boardNote,planGrid);root.querySelector('.ready-demo-stage').append(planBoard);
    const planLabels={weekend:['Weekend trip','01'],work:['Workday','02'],pet:['Pet care','03'],camping:['Camping trip','04'],gym:['Gym visit','05'],home:['Household errands','06']};
    const planCards=Object.create(null);
    for(const key of Object.keys(examples)){
        const button=document.createElement('button'), title=document.createElement('strong'), number=document.createElement('span'), detail=document.createElement('span'), meter=document.createElement('progress');
        button.type='button';button.className='ready-plan-card';number.className='ready-plan-number';number.textContent=planLabels[key][1];number.setAttribute('aria-hidden','true');title.textContent=planLabels[key][0];detail.className='ready-plan-detail';
        meter.max=examples[key].length;meter.value=0;meter.setAttribute('aria-hidden','true');
        button.append(number,title,detail,meter);planGrid.append(button);planCards[key]={button,detail,meter};
        button.addEventListener('click',()=>{if(scenario.value!==key){scenario.value=key;reset();}});
    }
    function showSessionProgress(){
        let done=0;
        for(const key of Object.keys(examples)){
            const total=examples[key].length, checked=(sessionPlans[key]||[]).filter(Boolean).length, complete=checked===total;
            if(complete)done++;
            const card=planCards[key];card.detail.textContent=complete?'All ready · '+checked+'/'+total:checked+'/'+total+' ready';card.meter.value=checked;
            card.button.setAttribute('aria-pressed',String(scenario.value===key));card.button.dataset.complete=String(complete);
        }
        planSummary.textContent=done+' of '+Object.keys(examples).length+' sample plans ready in this page. Closing or reloading the page clears them.';
    }
    const update = () => {
        const boxes = [...list.querySelectorAll('input[type="checkbox"]')], checked = boxes.filter(b => b.checked).length;
        if(Object.hasOwn(examples,scenario.value))sessionPlans[scenario.value]=boxes.map(b=>b.checked);
        progress.max = boxes.length; progress.value = checked; count.textContent = checked + ' of ' + boxes.length + ' ready';
        showSessionProgress();
        result.hidden = checked !== boxes.length;
        const guide=guideRoutes[scenario.value]||guideRoutes.weekend;
        nextGuide.textContent=guide[0];nextGuide.href=guide[1];

        fallback.hidden = true;
        copyStatus.textContent = '';
        status.textContent = checked === boxes.length ? 'Sample plan complete! You can choose another situation.' : checked ? (boxes.length - checked) + ' items left on your sample plan.' : 'Start checking off your essentials.';
    };
    const previews = {"weekend":["story-travel.webp","Trip preparation","ReadyKin trip packing list"],"work":["story-reminders.webp","Plan the workday","ReadyKin reminder timeline"],"pet":["story-pet.webp","Care routines","ReadyKin pet care screen"],"camping":["story-travel.webp","Prepare for a trip","ReadyKin trip packing list"],"gym":["story-reminders.webp","Keep routines close","ReadyKin reminder timeline"],"home":["story-errands.webp","Everyday errands","ReadyKin errands screen"]};
    const preview = root.querySelector('[data-ready-preview]'), previewTitle = root.querySelector('[data-ready-preview-title]');
    const reset = () => {
        const items = examples[scenario.value] || examples.weekend;
        const [file,title,alt] = previews[scenario.value] || previews.weekend;
        const imagePath='/images/readykin/'+file;
        if(preview.getAttribute('src')!==imagePath)preview.src=imagePath;
        if(preview.alt!==alt)preview.alt=alt;
        if(previewTitle.textContent!==title)previewTitle.textContent=title;
        list.replaceChildren(...items.map(item => {
            const label = document.createElement('label'), input = document.createElement('input'), text = document.createElement('span');
            label.className = 'ready-demo-item'; input.type = 'checkbox'; input.checked=!!sessionPlans[scenario.value]?.[items.indexOf(item)]; text.textContent = item;
            label.append(input, text); return label;
        }));
        update();
    };
    const checklistText = () => {
        const heading = scenario.options[scenario.selectedIndex]?.textContent || 'My sample checklist';
        return heading + '\n' + [...list.querySelectorAll('input[type="checkbox"]')].map(box => (box.checked ? '[x] ' : '[ ] ') + box.nextElementSibling.textContent).join('\n');
    };
    root.querySelector('.ready-demo-copy-button').addEventListener('click', async () => {
        const text = checklistText();
        try {
            if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
            await navigator.clipboard.writeText(text);
            fallback.hidden = true; copyStatus.textContent = 'Checklist copied.';
        } catch {
            fallback.hidden = false; const field = fallback.querySelector('textarea'); field.value = text; field.focus(); field.select();
            copyStatus.textContent = 'Copy the selected checklist text manually.';
        }
    });
    const download = document.createElement('button'); download.type = 'button'; download.className = 'ready-demo-copy-button'; download.textContent = 'Download checklist (.txt)';
    root.querySelector('.ready-demo-reset').before(download);
    download.addEventListener('click', () => {
        let url;
        try {
            url = URL.createObjectURL(new Blob([checklistText()+'\n'], {type:'text/plain;charset=utf-8'}));
            const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'readykin-sample-checklist.txt'; document.body.appendChild(anchor); anchor.click(); anchor.remove();
            fallback.hidden = true; copyStatus.textContent = 'Checklist download requested. Check your browser downloads.';
        } catch {
            fallback.hidden = false; const field = fallback.querySelector('textarea'); field.value = checklistText(); field.focus(); field.select(); copyStatus.textContent = 'Download unavailable. Copy the selected text manually.';
        } finally { if(url) setTimeout(() => URL.revokeObjectURL(url), 1000); }
    });

/* Explicit, local challenge sharing. Never publish automatically. */
{
 const button=document.createElement('button'), feedback=document.createElement('p'), fallback=document.createElement('textarea');
 button.type='button';button.textContent="Share sample plan";button.className="ready-demo-copy-button";
 feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
 fallback.readOnly=true;fallback.rows=4;fallback.hidden=true;fallback.setAttribute('aria-label',"Sample plan text");
 fallback.style.width='100%';fallback.style.boxSizing='border-box';
 root.querySelector('.ready-demo-tools').append(button,feedback,fallback);
 let busy=false;
 button.addEventListener('click',async()=>{
   if(busy)return;busy=true;fallback.hidden=true;feedback.textContent='';
   try{
     let text=(()=>'Try this ReadyKin sample checklist (example only):\n'+checklistText()+'\nMake your own plan with ReadyKin.')();
     const url=new URL(window.location.href);url.search='';if(Object.hasOwn(examples,scenario.value))url.searchParams.set('demo-scenario',scenario.value);url.hash="#try-readykin";text+='\n'+url.href;
     if(typeof navigator.share==='function'){try{await navigator.share({text});feedback.textContent='Share completed.';return;}catch(error){if(error?.name==='AbortError'){feedback.textContent='Share canceled.';return;}}}
     try{if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');await navigator.clipboard.writeText(text);feedback.textContent='Copied. You can paste it into a message.';}
     catch{fallback.value=text;fallback.hidden=false;fallback.focus();fallback.select();feedback.textContent='Copy the selected text manually.';}
   }catch{feedback.textContent='Sharing is unavailable. Please try again.';}
   finally{busy=false;}
 });
}
    scenario.addEventListener('change', reset); list.addEventListener('change', update);
    root.querySelector('.ready-demo-reset').addEventListener('click',()=>{delete sessionPlans[scenario.value];reset();});
    resetAll.addEventListener('click',()=>{for(const key of Object.keys(sessionPlans))delete sessionPlans[key];reset();});
    try{const requested=new URL(window.location.href).searchParams.get('demo-scenario');if(requested!==null&&Object.hasOwn(examples,requested))scenario.value=requested;}catch{}
    reset();
})();

/* Accessible screenshot viewer; original links remain the fallback. */
(() => {
  'use strict';
  const dialog=document.getElementById("ready-shot-viewer"),links=[...document.querySelectorAll(".ready-hero-image-link, .story-image-wrap a")],defaultDescription="ReadyKin screenshot";
  if(!dialog||typeof dialog.showModal!=='function'||!links.length)return;
  const get=n=>dialog.querySelector('[data-shot-'+n+']');
  const image=get('image'),caption=get('caption'),count=get('count'),previous=get('prev'),next=get('next'),close=get('close'),original=get('original');
  if(![image,caption,count,previous,next,close,original].every(Boolean))return;
  const frames=[],byHref=new Map();
  for(const link of links){
    if(!byHref.has(link.href)){byHref.set(link.href,frames.length);frames.push(link);}
  }
  let index=-1,opener=null,description='';
  const stage=image.parentElement;
  if(!stage)return;
  const toolbar=document.createElement('div'), label=document.createElement('label'), picker=document.createElement('select'), zoom=document.createElement('button'), help=document.createElement('p');
  toolbar.className='shot-detail-tools';
  label.textContent='Choose screenshot';picker.setAttribute('aria-label','Choose screenshot');
  zoom.type='button';zoom.className='shot-zoom-button';zoom.textContent='Enlarge details';zoom.setAttribute('aria-pressed','false');zoom.setAttribute('aria-disabled','true');
  help.id=dialog.id+'-detail-help';help.className='shot-detail-help';help.hidden=true;
  help.textContent='Scroll the enlarged image to read its details. Keyboard: Tab to the image area and use the arrow keys to scroll.';
  zoom.setAttribute('aria-describedby',help.id);
  for(const [i,link] of frames.entries()){
    const option=document.createElement('option');
    option.value=String(i);
    option.textContent=(i+1)+'. '+(link.querySelector('img')?.alt||link.getAttribute('aria-label')||defaultDescription);
    picker.append(option);
  }
  label.append(picker);toolbar.append(label,zoom,help);stage.before(toolbar);
  let enlarged=false;
  function setEnlarged(value){
    enlarged=!!value;
    stage.dataset.shotEnlarged=String(enlarged);
    zoom.setAttribute('aria-pressed',String(enlarged));
    zoom.textContent=enlarged?'Fit screenshot':'Enlarge details';
    help.hidden=!enlarged;
    if(enlarged){
      stage.setAttribute('tabindex','0');stage.setAttribute('role','region');
      stage.setAttribute('aria-label','Enlarged screenshot');stage.setAttribute('aria-describedby',help.id);
    }else{
      stage.removeAttribute('tabindex');stage.removeAttribute('role');
      stage.removeAttribute('aria-label');stage.removeAttribute('aria-describedby');
    }
    stage.scrollLeft=0;stage.scrollTop=0;
  }
  function refreshZoom(){
    zoom.setAttribute('aria-disabled',String(!(dialog.open&&index>=0&&image.complete&&image.naturalWidth>0)));
  }
  picker.addEventListener('change',()=>{
    const chosen=Number(picker.value);
    if(dialog.open&&Number.isInteger(chosen)&&chosen>=0&&chosen<frames.length)show(chosen);
  });
  zoom.addEventListener('click',()=>{
    if(zoom.getAttribute('aria-disabled')==='true'||!dialog.open)return;
    setEnlarged(!enlarged);
  });

  previous.disabled=next.disabled=false;
  count.setAttribute('aria-atomic','true');
  caption.setAttribute('aria-live','polite');
  image.loading='eager';
  image.removeAttribute('src');
  image.removeAttribute('width');
  image.removeAttribute('height');
  function show(i){
    const target=Math.max(0,Math.min(frames.length-1,i));
    if(index===target)return;
    index=target;
    setEnlarged(false);picker.value=String(index);zoom.setAttribute('aria-disabled','true');
    const link=frames[index],thumb=link.querySelector('img');
    description=thumb?.alt||link.getAttribute('aria-label')||defaultDescription;
    image.alt=description;
    caption.textContent=description;
    count.textContent=(index+1)+' / '+frames.length;
    previous.setAttribute('aria-disabled',String(index===0));
    next.setAttribute('aria-disabled',String(index===frames.length-1));
    original.href=link.href;
    image.src=link.href;refreshZoom();
  }
  image.addEventListener('error',()=>{
    if(dialog.open&&index>=0&&image.complete&&image.naturalWidth===0){
      setEnlarged(false);refreshZoom();
      caption.textContent=description+' — Preview unavailable. Try the original image link.';
    }
  });
  image.addEventListener('load',()=>{
    if(dialog.open&&index>=0&&image.naturalWidth>0){caption.textContent=description;refreshZoom();}
  });
  for(const link of links){
    link.addEventListener('click',event=>{
      if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
      if(link.hasAttribute('download'))return;
      try{if(!dialog.open)dialog.showModal();}catch{return;}
      event.preventDefault();
      opener=link;
      show(byHref.get(link.href));
      close.focus();
    });
  }
  previous.addEventListener('click',()=>{if(dialog.open&&index>0)show(index-1);});
  next.addEventListener('click',()=>{if(dialog.open&&index<frames.length-1)show(index+1);});
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('keydown',event=>{
    if(!dialog.open||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(event.target===picker||picker.contains(event.target)||(enlarged&&stage.contains(event.target)))return;
    const destinations={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:frames.length-1};
    if(!Object.hasOwn(destinations,event.key))return;
    event.preventDefault();
    show(destinations[event.key]);
  });
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    setEnlarged(false);image.removeAttribute('src');
    index=-1;refreshZoom();
    const target=opener;opener=null;
    if(target?.isConnected)target.focus();
  });
})();
