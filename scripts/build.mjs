import {mkdir,cp,rm,access,readFile,writeFile} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});await mkdir('dist');
for(const f of ['index.html','src'])await cp(f,'dist/'+f,{recursive:true});
const [html,css,core,app]=await Promise.all(['index.html','src/style.css','src/core.js','src/app.js'].map(x=>readFile(x,'utf8')));
const js=core.replace(/^export /gm,'')+'\n'+app.replace(/^import .*?;\n/,'');
await writeFile('dist/StudyFlow.html',html.replace('<link rel="stylesheet" href="src/style.css">','<style>'+css+'</style>').replace('<script type="module" src="src/app.js"></script>','<script>'+js+'</script>'));
await access('dist/index.html');console.log('Готово: dist/ (включая автономный StudyFlow.html)');
