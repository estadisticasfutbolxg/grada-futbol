'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hash=crypto.createHash('sha256');
for(const name of require('./history-model-files.json').sort()){
 hash.update(name+'\0');
 hash.update(fs.readFileSync(path.resolve(__dirname,'..',name)));
 hash.update('\0');
}
// These exact revisions keep the v80 score and historical snapshot model.
// The v90 revision adds an opt-in ideal XI and v91 aligns the ranking filter with the season sample.
// Any subsequent change to any tracked model input gets its own digest.
const digest=hash.digest('hex');
const equivalent=new Set([
 'e3c8e7c95d04ed006cf54a1eb09e2770f86e98735c4bcf8f5a00e0d435c5d62f',
 '894fcf4f0fd9f59679bda6ad8ae785da8a635be1bff4161bbd55684e6738d9c9',
 '527e047185fe83e46ec95fbec5b05abdf63c55ba6cf083737f89dfd2086aff7e'
]);
module.exports=equivalent.has(digest)?'73cadd4070219fdb0ce902bf6125fc720308a971d47f605a325625d09485f552':digest;
if(require.main===module)process.stdout.write(module.exports);
