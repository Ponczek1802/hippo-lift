const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const csvHashes=new Map([
  ['dist/przyklad-importu-treningow.csv','fd4f3e183d1b5e19e74a7ab579d42d251ded6f729fa681b4bf9816720a7a15a1'],
  ['dist/szablon-importu-treningow.csv','874a5b1b190790e9a10d494e4ee3ac85fbea4fa15351a535f6f3a1a81e65d220']
]);
const forbiddenPaths=[
  /(^|\/)(?:\.firebase|\.openai|\.aws|\.config|\.codex|\.agents|exports?|outputs?|backups?|screenshots?|secrets?|credentials?)(\/|$)/i,
  /(^|\/)(?:firebase-config\.js|\.firebaserc|credentials\.json|application_default_credentials\.json)$/i,
  /(^|\/)\.env(?:$|\.(?!example$))/i,
  /(?:service[-_]?account|firebase-adminsdk).*\.json$/i,
  /\.(?:pem|key|p12|pfx|sqlite3?|db|bak|zip|tar|gz|tgz|log)$/i
];
const contentChecks=[
  ['private-key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['firebase-web-key',/AIza[0-9A-Za-z_-]{30,}/],
  ['github-token',/(?:github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,})/],
  ['cloud-access-key',/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['service-account-secret',/"(?:private_key|refresh_token|client_secret|access_token)"\s*:\s*"[^"\s]{12,}"/],
  ['bearer-token',/Bearer\s+[A-Za-z0-9_.-]{30,}/],
  ['local-user-path',/[A-Z]:[\\/](?:Users|Projekty)[\\/]/i],
  ['site-project-binding',/\bappgprj_[A-Za-z0-9]{16,}/],
  ['firebase-project-domain',/\b(?!YOUR_)[A-Za-z0-9][A-Za-z0-9_-]*\.(?:firebaseapp\.com|appspot\.com|firebasestorage\.app)\b/i]
];
function inspect(relative,buffer){
  const file=relative.replaceAll('\\','/'),findings=[];
  if(forbiddenPaths.some(pattern=>pattern.test(file)))findings.push('private-file');
  const text=buffer.toString('utf8');
  if(file.endsWith('.csv')){
    const hash=crypto.createHash('sha256').update(text.replace(/^\uFEFF/,'').replaceAll('\r\n','\n')).digest('hex');
    if(csvHashes.get(file)!==hash)findings.push('unreviewed-csv');
  }
  for(const [name,pattern]of contentChecks)if(pattern.test(text))findings.push(name);
  for(const match of text.matchAll(/\b[A-Z0-9._%+-]+@([A-Z0-9.-]+\.[A-Z]{2,})\b/gi)){
    if(!/^(?:example\.(?:com|org|net|invalid)|localhost)$/i.test(match[1])&&!match[1].endsWith('.example.com')){
      findings.push('non-example-email');break;
    }
  }
  return findings;
}
function git(args,encoding='utf8'){
  return cp.execFileSync('git',['-C',root,...args],{encoding,stdio:['ignore','pipe','ignore']});
}
function hasRepository(){
  try{
    const actual=fs.realpathSync(git(['rev-parse','--show-toplevel']).trim()),expected=fs.realpathSync(root);
    return process.platform==='win32'?actual.toLowerCase()===expected.toLowerCase():actual===expected;
  }catch{return false}
}
const localPaths=new Set(['dist/firebase-config.js','.firebaserc','.env','credentials.json','application_default_credentials.json']);
const localDirs=new Set(['.git','node_modules','.firebase','.openai','.aws','.config','.codex','.agents','.secrets','secrets','exports','outputs','backups','screenshots','coverage','.vscode','.idea']);
function collectFiles(){
  if(hasRepository())return [...new Set(git(['ls-files','--cached','--others','--exclude-standard','-z']).split('\0').filter(Boolean))].sort();
  const files=[];
  function walk(dir,prefix=''){
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      const relative=prefix+entry.name;
      if(entry.isDirectory()){
        if(!localDirs.has(entry.name))walk(path.join(dir,entry.name),relative+'/');
      }else if(!localPaths.has(relative)&&!entry.name.startsWith('.env.')&&!entry.name.endsWith('.log'))files.push(relative);
    }
  }
  walk(root);return files.sort();
}
function audit(mode='working'){
  const findings=[];let count=0;
  function check(file,buffer){count++;for(const category of inspect(file,buffer))findings.push({file,category})}
  if(mode==='history'){
    if(!hasRepository())throw Error('No local Git repository. Create it before auditing commit history.');
    const commits=git(['rev-list','--all']).trim().split(/\s+/).filter(Boolean),seen=new Set();
    for(const commit of commits){
      for(const row of git(['ls-tree','-r','-z',commit]).split('\0').filter(Boolean)){
        const [meta,file]=row.split('\t'),[fileMode,type,sha]=meta.split(' '),key=file+'\0'+sha;
        if(type!=='blob'||seen.has(key))continue;seen.add(key);
        if(fileMode==='120000')findings.push({file,category:'symlink'});
        check(file,git(['cat-file','blob',sha],null));
      }
    }
  }else if(mode==='staged'){
    if(!hasRepository())throw Error('No local Git repository. Run this command from the prepared project.');
    for(const file of git(['diff','--cached','--name-only','--diff-filter=ACMR','-z']).split('\0').filter(Boolean))check(file,git(['show',':'+file],null));
  }else{
    for(const file of collectFiles()){
      const absolute=path.join(root,file);if(!fs.existsSync(absolute))continue;
      if(fs.lstatSync(absolute).isSymbolicLink()){findings.push({file,category:'symlink'});continue}
      check(file,fs.readFileSync(absolute));
    }
  }
  return {count,findings};
}
if(require.main===module){
  try{
    const mode=process.argv.includes('--history')?'history':process.argv.includes('--staged')?'staged':'working';
    const result=audit(mode);
    if(result.findings.length){
      console.error('Publication check failed. Only paths and categories are shown; secret values are omitted.');
      for(const finding of result.findings)console.error(finding.file+': '+finding.category);
      process.exitCode=1;
    }else console.log('PASS: '+result.count+' files checked ('+mode+'); no blocked data patterns detected.');
  }catch(error){console.error(error.message);process.exitCode=1}
}
module.exports={inspect,collectFiles,audit};
