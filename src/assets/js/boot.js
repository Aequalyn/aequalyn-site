// Wear the chosen theme before the first paint, on every page: loaded without defer, so it
// runs first, and a file of its own, not inline, so the Content-Security-Policy can forbid
// inline scripts.
(function(){try{var t=JSON.parse(localStorage.getItem("ae-theme")||"null");if(!t||!t.palette)return;var r=document.documentElement;
for(var k in t.palette)r.style.setProperty("--ae-"+k,t.palette[k]);var e=t.border&&t.border.length?t.border:[t.palette.accentPrimary,t.palette.accentCyan];
r.style.setProperty("--ae-edgeA",e[0]);r.style.setProperty("--ae-edgeB",e[1]||e[0]);r.dataset.variant=t.variant==="light"?"light":"dark";r.dataset.theme=t.id;if(t.effect)r.dataset.effect=t.effect;
var c=t.circles||[];for(var i=0;i<3;i++)if(c[i])r.style.setProperty("--ae-c"+(i+1),c[i]);
var w=t.scene||t.preview;if(w)r.style.setProperty("--ae-wall","url("+JSON.stringify(w)+")");
}catch(_){}})();
