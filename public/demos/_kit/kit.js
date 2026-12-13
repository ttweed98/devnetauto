/* devnetauto demo kit: theme toggle shared by every demo.
   Needs a button#themeBtn containing span#themeLbl. The choice is
   remembered per browser under "ad-theme". */
(function(){
  var root=document.documentElement;
  function get(){try{return localStorage.getItem('ad-theme')}catch(e){return null}}
  function set(v){try{localStorage.setItem('ad-theme',v)}catch(e){}}
  var saved=get(); if(saved) root.dataset.theme=saved;
  function eff(){return root.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}
  function paint(){var l=document.getElementById('themeLbl');if(l)l.textContent=eff()==='dark'?'Light':'Dark'}
  document.addEventListener('DOMContentLoaded',function(){
    var b=document.getElementById('themeBtn');
    if(b)b.addEventListener('click',function(){root.dataset.theme=eff()==='dark'?'light':'dark';set(root.dataset.theme);paint()});
    paint();
  });
})();
