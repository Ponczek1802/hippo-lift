const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
let html, closed = false, calls = [];
function field(value = '') { return { value, type:'password', validity:{valid:true}, addEventListener(){}, setCustomValidity(message){this.validity.valid=!message}, reportValidity(){return this.validity.valid} }; }
const email=field('hippo@example.com'),password=field('123456'),confirm=field('123456'),error={textContent:''};
const submit={textContent:'Utwórz konto'},switchButton={},toggle={dataset:{password:'auth-password'},setAttribute(k,v){this[k]=v}};
const nodes={'[name="email"]':email,'[name="password"]':password,'[name="confirmPassword"]':confirm,'#auth-error':error,'#switch-auth':switchButton,'[type="submit"]':submit,'#auth-password':password};
const form={querySelector:s=>nodes[s],querySelectorAll:s=>s==='[data-password]'?[toggle]:[submit,switchButton,toggle],reportValidity:()=>true};
const context={document:{querySelector:()=>form}};
vm.createContext(context);
vm.runInContext(fs.readFileSync('dist/auth-ui.js','utf8').replace('export function','function')+';globalThis.show=showAuthForm;',context);
const config={register:true,modal:s=>html=s,firebase:{auth:{},createUserWithEmailAndPassword:async(...args)=>calls.push(args)},onSuccess:()=>closed=true,email:'hippo@example.com'};
(async()=>{
context.show(config);
assert(html.includes('minlength="6"'));assert(html.includes('Powtórz hasło'));assert(html.includes('Minimum 6 znaków.'));
toggle.onclick();assert.equal(password.type,'text');assert.equal(toggle['aria-pressed'],'true');toggle.onclick();assert.equal(password.type,'password');
confirm.value='different';await form.onsubmit({preventDefault(){}});assert.equal(calls.length,0);assert(!confirm.validity.valid);
confirm.value='123456';await form.onsubmit({preventDefault(){}});assert.equal(calls.length,1);assert.equal(calls[0][1],'hippo@example.com');assert(closed);
switchButton.onclick();assert(html.includes('Miło Cię widzieć'));assert(!html.includes('Powtórz hasło'));
console.log('PASS: registration view, password requirement, visibility, mismatch guard, Firebase registration call, login switch');
})().catch(err=>{console.error(err);process.exitCode=1});
