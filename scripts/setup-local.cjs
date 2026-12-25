const fs=require('node:fs'),path=require('node:path');
function setupLocal(root=path.resolve(__dirname,'..')){
  const example=path.join(root,'dist','firebase-config.example.js');
  const target=path.join(root,'dist','firebase-config.js');
  try{
    fs.copyFileSync(example,target,fs.constants.COPYFILE_EXCL);
    return true;
  }catch(error){if(error.code==='EEXIST')return false;throw error}
}
if(require.main===module){
  console.log(setupLocal()?'Created local Firebase configuration (local mode).':'Kept existing local Firebase configuration.');
}
module.exports={setupLocal};
