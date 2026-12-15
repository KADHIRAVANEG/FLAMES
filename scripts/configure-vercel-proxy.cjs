#!/usr/bin/env node
// Emits a reviewed static-frontend configuration; never changes a live deployment.
const fs=require('node:fs');const path=require('node:path');
function proxyConfiguration(origin){
 const url=new URL(origin);
 if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||['localhost','127.0.0.1','::1'].includes(url.hostname))throw new Error('Use the public HTTPS API origin only, with no path, credentials, query or fragment.');
 return {$schema:'https://openapi.vercel.sh/vercel.json',framework:'vite',installCommand:'npm ci',buildCommand:'npm run build --workspace=@fortisim/engine && npm run build --workspace=@fortisim/frontend',outputDirectory:'packages/frontend/dist',rewrites:[{source:'/api/:path*',destination:url.origin+'/api/:path*'},{source:'/(.*)',destination:'/index.html'}]};
}
if(require.main===module){try{const[origin,output]=process.argv.slice(2);if(!origin||!output)throw new Error('Usage: node scripts/configure-vercel-proxy.cjs https://api.your-domain.example NEW_OUTPUT_FILE');const config=proxyConfiguration(origin);fs.writeFileSync(path.resolve(output),JSON.stringify(config,null,2)+'\n',{flag:'wx'});console.log('Created proxy configuration. Review it before replacing vercel.json; the destination API must be live first.');}catch(error){console.error(error.message);process.exitCode=1;}}
module.exports={proxyConfiguration};
