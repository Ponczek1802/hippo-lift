const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const nodes=new Map(),cache=new Map();
function node(s){if(!nodes.has(s))nodes.set(s,{innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){}},addEventListener(){},scrollIntoView(){},showModal(){},close(){}});return nodes.get(s)}
const context={document:{body:{dataset:{}},querySelector:node,querySelectorAll:()=>[]},localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)},window:{firebaseConfig:null,scrollTo(){}},crypto:require('node:crypto').webcrypto,console,Intl,Date,setTimeout:()=>0,clearTimeout(){}};
vm.createContext(context);
vm.runInContext(fs.readFileSync('dist/persistence.js','utf8').replaceAll('export ',''),context);
vm.runInContext(fs.readFileSync('dist/exercise-traits.js','utf8').replaceAll('export ',''),context);
vm.runInContext(fs.readFileSync('dist/exercise-catalog.js','utf8').replaceAll('export ',''),context);
let source=fs.readFileSync('dist/app.js','utf8').replace(/^import .*;\r?\n/gm,'');
vm.runInContext(source,context);
vm.runInContext(`for(const weight of [0,1.25,2.75,12.345,1999.999]){if(!validSet({weight,reps:8}))throw Error('Rejected decimal '+weight)}for(const weight of [-1,2001,NaN,Infinity]){if(validSet({weight,reps:8}))throw Error('Accepted invalid weight')}`,context);
const input={dataset:{ex:'squat',row:'0',field:'weight'},value:'1,25',setCustomValidity(message){this.error=message},checkValidity(){return !this.error},setAttribute(){},blur(){this.blurred=true},closest(){return null}};
context.document.querySelectorAll=selector=>selector==='[data-field]'?[input]:[];
vm.runInContext('data.activeSession={id:"decimal",date:today(),exercises:["squat"]};draft(data.activeSession);bindSessionFields()',context);
input.oninput();assert.equal(vm.runInContext('draft(data.activeSession).squat[0].weight',context),1.25);assert.equal(input.error,'');
input.value='2.375';input.oninput();assert.equal(vm.runInContext('draft(data.activeSession).squat[0].weight',context),2.375);
input.value='abc';input.oninput();assert(input.error);
const reps={focused:false,focus(options){this.focused=true;assert.equal(options.preventScroll,true)}};
input.closest=()=>({querySelector:()=>reps});
let prevented=false;input.onkeydown({key:'Enter',preventDefault(){prevented=true}});assert(prevented&&reps.focused&&!input.blurred);
input.closest=()=>null;
for(const field of ['reps','seconds']){input.dataset.field=field;input.blurred=false;input.onkeydown({key:'Enter',preventDefault(){}});assert(input.blurred)}
input.blurred=false;
input.onkeydown({key:'Tab',preventDefault(){throw Error('Unexpected interception')}});assert(!input.blurred);
input.dataset.field='weight';
let fallback=false;input.onkeydown({key:'Enter',preventDefault(){fallback=true}});assert(fallback&&input.blurred);
console.log('PASS: decimal validation, comma/dot input, invalid input, Enter dismisses keyboard');
