'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hash=crypto.createHash('sha256');
for(const name of require('./history-model-files.json').sort()){
 hash.update(name+'\0');
 hash.update(fs.readFileSync(path.resolve(__dirname,'..',name)));
 hash.update('\0');
}
// Only this exact UI revision of ideal.js and nations.js shares v80's model.
// Any subsequent change to any tracked model input gets its own digest.
const digest=hash.digest('hex');
module.exports=digest==='e3c8e7c95d04ed006cf54a1eb09e2770f86e98735c4bcf8f5a00e0d435c5d62f'?'73cadd4070219fdb0ce902bf6125fc720308a971d47f605a325625d09485f552':digest;
if(require.main===module)process.stdout.write(module.exports);
