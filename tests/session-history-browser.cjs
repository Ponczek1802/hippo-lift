/* Optional real-browser regression: install Playwright separately or set NODE_PATH to it.
 * BROWSER_EXECUTABLE can point to an existing Chromium/Chrome. No production data is loaded.
 * PR_MEDIA_DIR optionally writes real screenshots from a separate synthetic example. */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../dist');
const set=(weight,reps,extra={})=>({type:'reps',loadMode:'weight',weight,reps,seconds:'',done:true,...extra});
const time=seconds=>({type:'time',seconds,weight:'',reps:'',done:true});
const blank=(type='reps',loadMode='weight')=>({type,loadMode,weight:'',reps:'',seconds:'',done:false});
const date='2026-12-28',id='fixture-active',traits={perSide:false,steps:false};
const exercise=(id,name,sets,note='')=>({id,name,sets,note});
const workout=(id,date,name,exercises)=>({id,date,name,exercises});
const squat=(sets,note)=>exercise('squat','Przysiad ze sztangą',sets,note);
const longNote='Test znaków <img src=x onerror=alert(1)> & "cytat".\n'+('BezSpacji'.repeat(100));
const latestSets=[set(0,12),set(42.5,8,{loadMode:'assistance',perSide:true}),time(86400),set(0.00000000001,1000,{repsUnit:'steps',perSide:true}),set(1999.9999,1000)];
const history=[
  workout('old','2026-09-01','Najstarszy — nie pokazuj',[squat([set(99,9)],'Stara notatka')]),
  workout('same-earlier','2026-12-21','Wcześniejszy tego dnia',[squat([set(10,4)],'')]),
  workout('other','2026-12-27','Inne ćwiczenie',[exercise('bench','Wyciskanie sztangi leżąc',[set(50,5)],'   ')]),
  workout('latest','2026-12-21','Najnowszy tego dnia',[squat(latestSets,longNote)]),
  workout('third','2026-12-10','Trzeci trening',[squat([set(12.375,7)],'Dwie linie.\nDruga linia.')])
];
const demoHistory=[
  workout('demo-first','2026-12-12','Trening A',[squat([set(45,10),set(45,8),set(47.5,6)],'Dobre tempo.')]),
  workout('demo-second','2026-12-19','Trening A',[squat([set(47.5,10),set(47.5,8),set(50,6)],'Ostatnia seria wymagająca.')]),
  workout('demo-third','2026-12-25','Trening A',[squat([set(47.5,10),set(50,8),set(50,6)],'Dobra głębokość. Kontroluj tempo w ostatniej serii.')])
];
function state(demo=false){
  return {
    exercises:[{id:'squat',name:'Przysiad ze sztangą',group:'Nogi',traits},{id:'bench',name:'Wyciskanie sztangi leżąc',group:'Klatka piersiowa',traits},{id:'row',name:'Wiosłowanie hantlem',group:'Plecy',traits}],
    exerciseCatalogVersion:1,exerciseTraitDefaultsVersion:1,
    plans:[{id:'demo-plan',day:0,name:'Trening A',exercises:['squat','bench','row']}],
    history:demo?demoHistory:history,
    drafts:{[date+'-'+id]:{squat:demo?[blank(),blank(),blank()]:[blank(),blank('reps','assistance'),blank('time'),blank(),blank()],bench:[blank()],row:[blank()]}},
    activeSession:{id,date,name:'Trening A',exercises:['squat','bench','row'],sourcePlanId:'demo-plan',exerciseTraits:{squat:traits,bench:traits,row:traits},ui:{collapsedExercises:{squat:false,bench:true,row:true}}}
  };
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  // A test never reads the local Firebase config or makes account requests.
  if(pathname==='/firebase-config.js'){res.writeHead(200,{'Content-Type':mime['.js']});return res.end('window.firebaseConfig=null;')}
  const p=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!p.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
  fs.readFile(p,(err,body)=>{if(err){res.writeHead(404);return res.end()}res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');res.end(body)});
});
const sizes=[
  ['small phone',320,568,true],['phone',375,812,true],['large phone',430,932,true],
  ['landscape phone',667,375,true],['tablet portrait',768,1024,true],['tablet landscape',1024,768,true],
  ['desktop',1440,900,false]
];
const n=value=>Number(value).toLocaleString('pl-PL',{maximumFractionDigits:20});
async function openPage(browser,base,width,height,mobile,theme,demo=false){
  const context=await browser.newContext({viewport:{width,height},screen:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  // Disable external requests; the test data must not be sent anywhere.
  await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
  await page.addInitScript(({data,theme})=>{
    localStorage.setItem('sb-local-v1',JSON.stringify(data));
    localStorage.setItem('hippo-lift-theme',theme);
  },{data:state(demo),theme});
  await page.goto(base+'/',{waitUntil:'domcontentloaded'});
  await page.locator('[data-workout-exercise="squat"] .exercise-timeline').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
  return {context,page,errors};
}
async function checkGeometry(page,exerciseLocator,description){
  const data=await exerciseLocator.evaluate(article=>{
    const nodes=[...article.querySelectorAll('.exercise-timeline,.exercise-timeline summary,.exercise-timeline-list,.timeline-results,.timeline-results li,.timeline-results li>b,.timeline-note,.timeline-note p,.series-previous,.series-previous>b')].filter(el=>el.getClientRects().length);
    const out=nodes.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.className||el.tagName,el.clientWidth,el.scrollWidth]);
    return {out,bodyWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,articleWidth:article.getBoundingClientRect().width,articleRight:article.getBoundingClientRect().right};
  });
  assert.equal(data.scrollWidth<=data.bodyWidth+1,true,description+': horizontal page overflow '+JSON.stringify(data));
  assert.deepEqual(data.out,[],description+': content overflow');
  assert.equal(data.articleRight<=data.bodyWidth+1,true,description+': exercise outside viewport');
}
async function verifyDevice(browser,base,[name,w,h,mobile],theme){
  const {context,page,errors}=await openPage(browser,base,w,h,mobile,theme);
  try{
    const article=page.locator('[data-workout-exercise="squat"]'),details=article.locator('.exercise-timeline'),summary=details.locator('summary');
    const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('sb-local-v1')).history);
    assert.equal(await details.getAttribute('open'),null);
    const box=await summary.boundingBox();assert(box.height>=44,'Touch target must be at least 44 CSS px');
    assert.equal(await article.locator('.series-previous').count(),0);
    assert.equal(await article.locator('[data-field="weight"]').first().getAttribute('placeholder'),'0');
    assert.equal(await article.locator('[data-field="reps"]').first().getAttribute('placeholder'),'12');
    const expected=['0 kg × 12 powt.', '42,5 kg wspomagania × 8 powt. / stronę','86\u00a0400 sek.',n(0.00000000001)+' kg × '+n(1000)+' krok. / stronę',n(1999.9999)+' kg × '+n(1000)+' powt.'];
    // Compare using the platform's locale, preserving decimal precision and units.
    expected[2]=n(86400)+' sek.';
    await checkGeometry(page,article,name+' '+theme+' collapsed');
    if(mobile)await summary.tap();else{await summary.focus();await summary.press('Enter')}
    assert.equal(await details.getAttribute('open'),'');
    const entries=details.locator('.exercise-timeline-list>li');
    assert.equal(await entries.count(),3);
    assert.deepEqual(await entries.locator('.timeline-workout-name').allTextContents(),['Najnowszy tego dnia','Wcześniejszy tego dnia','Trzeci trening']);
    assert.deepEqual(await entries.first().locator('.timeline-results li>b').allTextContents(),expected);
    assert.equal(await entries.first().locator('.timeline-note p').textContent(),longNote);
    assert.equal(await entries.nth(1).locator('.timeline-note').count(),0);
    assert.equal(await entries.nth(2).locator('.timeline-note p').textContent(),'Dwie linie.\nDruga linia.');
    assert.equal(await details.locator('img').count(),0);
    assert.doesNotMatch(await details.innerText(),/Najstarszy|Inne ćwiczenie|Stara notatka|NaN/);
    await checkGeometry(page,article,name+' '+theme+' expanded');
    if(mobile)await summary.tap();else await summary.press('Space');
    assert.equal(await details.getAttribute('open'),null);
    await article.locator('[data-field="weight"]').first().fill('55,25');
    await article.locator('[data-field="reps"]').first().fill('6');
    assert.equal(await article.locator('.series-previous').count(),0);
    assert.equal(await article.locator('[data-field="weight"]').first().inputValue(),'55,25');
    assert.equal(await article.locator('[data-field="reps"]').first().inputValue(),'6');
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('sb-local-v1')).history),before);
    // Expand the remaining exercises; one has one result but a whitespace-only note,
    // the other has no history. Neither should inherit the squat history.
    const bench=page.locator('[data-workout-exercise="bench"]'),row=page.locator('[data-workout-exercise="row"]');
    await bench.locator('[data-toggle-exercise]').click();
    await bench.locator('.exercise-timeline>summary').click();
    assert.equal(await bench.locator('.exercise-timeline-list>li').count(),1);
    assert.equal(await bench.locator('.timeline-note').count(),0);
    assert.equal(await bench.locator('.timeline-results li>b').textContent(),'50 kg × 5 powt.');
    await row.locator('[data-toggle-exercise]').click();
    assert.match(await row.locator('.exercise-recap-empty').innerText(),/Brak wcześniejszych wyników/);
    assert.equal(await row.locator('.series-previous').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS: '+name+' '+w+'×'+h+' '+theme+' — 3 entries, values, notes, input, empty state, no overflow');
  }finally{await context.close()}
}
async function media(browser,base,dir){
  fs.mkdirSync(dir,{recursive:true});
  for(const [name,w,h,mobile,theme,expand] of [
    ['phone-collapsed',390,844,true,'light',false],
    ['phone-expanded',390,932,true,'light',true],
    ['tablet-dark',768,1024,true,'dark',true],
    ['desktop-expanded',1440,1100,false,'light',true]
  ]){
    const {context,page}=await openPage(browser,base,w,h,mobile,theme,true);
    try{
      const article=page.locator('[data-workout-exercise="squat"]');
      if(expand)await article.locator('.exercise-timeline>summary').click();
      await page.evaluate(scrollToHistory=>{const panel=document.querySelector('[data-workout-exercise=squat] .exercise-timeline');window.scrollTo(0,scrollToHistory?panel.getBoundingClientRect().top+window.scrollY-75:0)},name==='phone-expanded');
      await page.screenshot({path:path.join(dir,name+'.png'),animations:'disabled'});
    }finally{await context.close()}
  }
}
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
  try{
    for(const size of sizes)for(const theme of ['light','dark'])await verifyDevice(browser,base,size,theme);
    if(process.env.PR_MEDIA_DIR)await media(browser,base,process.env.PR_MEDIA_DIR);
  }finally{await browser.close()}
})().then(()=>server.close()).catch(err=>{console.error(err);server.close();process.exitCode=1});
