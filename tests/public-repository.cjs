const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {inspect,audit}=require('../scripts/check-public.cjs'),{setupLocal}=require('../scripts/setup-local.cjs');
const check=(file,text)=>inspect(file,Buffer.from(text));
assert(check('dist/firebase-config.js','window.firebaseConfig = null;').includes('private-file'));
assert(check('.firebaserc','{}').includes('private-file'));
assert(check('.openai/hosting.json','{}').includes('private-file'));
assert(check('exports/training.json','{}').includes('private-file'));
assert(check('training.csv','Data;Trening').includes('unreviewed-csv'));
assert(check('dist/przyklad-importu-treningow.csv','Data;Trening\nchanged').includes('unreviewed-csv'));
assert(check('dist/app.js','const value = "'+'AIza'+'X'.repeat(35)+'";').includes('firebase-web-key'));
assert(check('dist/app.js','const value = "'+'github_pat_'+'x'.repeat(40)+'";').includes('github-token'));
assert(check('dist/app.js','-----BEGIN '+'PRIVATE KEY-----').includes('private-key'));
assert(check('README.md',['person','private-mail.test'].join('@')).includes('non-example-email'));
assert.deepEqual(check('dist/auth-ui.js','const password = field; const example = "hippo@example.com";'),[]);
assert.deepEqual(check('dist/firebase-config.example.js','window.firebaseConfig = null;'),[]);
assert.deepEqual(audit().findings,[]);

const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'hippo-public-'));
try{
  fs.mkdirSync(path.join(temporary,'dist'));
  const config=path.join(temporary,'dist','firebase-config.js');
  fs.writeFileSync(path.join(temporary,'dist','firebase-config.example.js'),'window.firebaseConfig = null;');
  assert.equal(setupLocal(temporary),true);assert.equal(fs.readFileSync(config,'utf8'),'window.firebaseConfig = null;');
  fs.writeFileSync(config,'// keep local changes\nwindow.firebaseConfig = null;');
  assert.equal(setupLocal(temporary),false);assert(fs.readFileSync(config,'utf8').startsWith('// keep local changes'));
}finally{
  // Verify the exact, owned temporary directory before removing test fixtures.
  const actual=fs.realpathSync(temporary),parent=fs.realpathSync(os.tmpdir());
  if(path.dirname(actual).toLowerCase()!==parent.toLowerCase()||!path.basename(actual).startsWith('hippo-public-'))throw Error('Unexpected temporary test path');
  fs.rmSync(actual,{recursive:true});
}
console.log('PASS: publication guard blocks secrets/private exports, accepts examples, and setup preserves local configuration');
