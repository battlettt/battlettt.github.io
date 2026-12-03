const J={exports:{}};(function(dr){"use strict";var Z={C:0,D:2,E:4,F:5,G:7,A:9,B:11},_e=[null,"B major","F# major","Db major","Ab major","Eb major","Bb major","F major","C major","G major","D major","A major","E major"],ke=[null,"Ab minor","Eb minor","Bb minor","F minor","C minor","G minor","D minor","A minor","E minor","B minor","F# minor","C# minor"],Ee=/^0?(1[0-2]|[1-9])\s*([AaBb])$/,Me=["m","-","min","minor","moll"],Se=["","M","maj","major","dur"],xe=["#","\u266F","-sharp","sharp"],Ae=["\u266D","-flat","flat","b"];function F(e){this.name="KeyParseError",this.message=e}F.prototype=Object.create(Error.prototype);function A(e,r){var t=r==="A";return{number:e,letter:r,code:e+r,minor:t,mode:t?"minor":"major",name:(t?ke:_e)[e]}}function C(e,r){return A(((e.number-1+r)%12+12)%12+1,e.letter)}function gr(e){return A(e.number,e.letter==="A"?"B":"A")}function O(e,r){return e.number===r.number&&e.letter===r.letter}function je(e,r){var t=r?(e+3)%12:e%12,n=t*7%12;return A((n+7)%12+1,r?"A":"B")}function $(e){if(e==null)throw new F("key is missing");var r=String(e).trim();if(!r)throw new F("key is empty");var t=Ee.exec(r);if(t)return A(parseInt(t[1],10),t[2].toUpperCase());var n=new F("unrecognised key '"+r+"' (expected e.g. '8A', 'A minor', 'Am', 'C')"),o=r[0].toUpperCase();if(!(o in Z))throw n;for(var a=Z[o],i=r.slice(1).trim(),c=i.toLowerCase(),s=[[xe,1],[Ae,-1]],l=0;l<s.length;l++){for(var u=s[l][0],h=null,d=0;d<u.length;d++)if(c.indexOf(u[d])===0){h=u[d];break}if(h){a+=s[l][1],i=i.slice(h.length).trim();break}}var m;if(i==="m"||i==="M")m=i==="m";else if(Me.indexOf(i.toLowerCase())>=0)m=!0;else if(Se.indexOf(i.toLowerCase())>=0)m=!1;else throw n;return je((a%12+12)%12,m)}function yr(){for(var e=[],r=1;r<=12;r++)e.push(A(r,"A")),e.push(A(r,"B"));return e}function ee(e){return(e.number-1)*2+(e.letter==="A"?0:1)}function Be(e,r){var t=Math.abs(e.number-r.number)%12;return Math.min(t,12-t)}function W(e,r){if(O(e,r))return["compatible","same key"];if(e.letter===r.letter){if(O(r,C(e,1)))return["compatible","+1 on the wheel (up a fifth)"];if(O(r,C(e,-1)))return["compatible","-1 on the wheel (down a fifth)"];if(O(r,C(e,2)))return["energy_boost","+2 on the wheel (up a whole tone)"];if(O(r,C(e,-2)))return["energy_drop","-2 on the wheel (down a whole tone)"]}else if(e.number===r.number)return["compatible","relative major/minor (letter swap)"];return["clash",Be(e,r)+" steps apart"+(e.letter===r.letter?"":" and a mode change")]}var re={title:["title","name","track","trackname","tracktitle","song","songname"],artist:["artist","artists","artistname","artistnames","performer","by"],key:["key","musicalkey","initialkey","camelot","camelotkey","keycamelot","tonality"],bpm:["bpm","tempo","beatsperminute"],energy:["energy","energylevel","energyscore","intensity"],duration:["duration","length","time","durationms","durationseconds"],genre:["genre","genres","style"]},Pe=["title","artist","key","bpm","energy"],te=20,ne=300,ae=100,oe=/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;function M(e,r){this.name="PlaylistParseError",this.errors=r||[],this.message=e+this.errors.map(function(t){return`
  - `+t.toString()}).join("")}M.prototype=Object.create(Error.prototype);function B(e,r){this.row=e,this.message=r}B.prototype.toString=function(){return"row "+this.row+": "+this.message};function ie(e){return String(e).trim().toLowerCase().replace(/^﻿/,"").replace(/[\s_\-()]+/g,"")}function se(e){var r={};Object.keys(re).forEach(function(n){re[n].forEach(function(o){o in r||(r[o]=n)})});var t={};return e.forEach(function(n,o){var a=r[ie(n)];a&&!(a in t)&&(t[a]=[o,ie(n)])}),t}function k(e,r){var t=Math.pow(10,r||0);return Math.floor(e*t+.5)/t}function g(e){return String(e)}function U(e){return"'"+String(e)+"'"}function z(e,r){var t=e==null?"":String(e).trim().replace(/,/g,".");if(!t)throw new Error(r+" is missing");if(!oe.test(t))throw new Error(r+" "+U(e)+" is not a number");return parseFloat(t)}function Te(e,r){var t=e==null?"":String(e).trim();if(!t)return null;if(t.indexOf(":")>=0){for(var n=0,o=t.split(":"),a=0;a<o.length;a++){if(!oe.test(o[a].trim()))throw new Error("duration "+U(e)+" is not like 3:45");n=n*60+parseFloat(o[a])}return n}var i=z(t,"duration");if(i<0)throw new Error("duration "+U(e)+" is negative");return r==="durationms"||i>1e4?i/1e3:i}function Fe(e){var r=[],t=String(e.title===void 0||e.title===null?"":e.title).trim(),n=String(e.artist===void 0||e.artist===null?"":e.artist).trim();t||r.push("title is missing");var o=null,a=null,i=null,c=null;try{o=$(e.key)}catch(l){r.push(l.message)}try{a=z(e.bpm,"bpm"),(a<te||a>ne)&&r.push("bpm "+g(a)+" is outside "+te+"-"+ne)}catch(l){r.push(l.message)}try{i=z(e.energy,"energy"),(i<0||i>ae)&&r.push("energy "+g(i)+" is outside 0-"+ae)}catch(l){r.push(l.message)}try{c=Te(e.duration,e._durationHeader||"")}catch(l){r.push(l.message)}if(r.length)throw new Error(r.join("; "));var s=String(e.genre===void 0||e.genre===null?"":e.genre).trim()||null;return{title:t,artist:n,key:o,bpm:a,energy:i,keyRaw:String(e.key).trim(),duration:c,genre:s,label:n?n+" - "+t:t}}function Oe(e){if(!e.length)return"0-10";var r=Math.max.apply(null,e.map(function(o){return o.energy})),t,n;if(r<=1)t=10,n="0-1";else if(r>10)t=.1,n="0-100";else return"0-10";return e.forEach(function(o){o.energy=k(o.energy*t,2)}),n}function Q(e,r,t,n,o){var a=[],i=[];if(e.forEach(function(l){if(l[1]instanceof B){i.push(l[1]);return}try{a.push(Fe(l[1]))}catch(u){i.push(new B(l[0],u.message))}}),i.length&&!n)throw new M(i.length+" invalid row(s) in "+t+" input",i);if(!a.length)throw new M(o,i);var c=Oe(a),s=i.map(function(l){return"skipped "+l.toString()});return c!=="0-10"&&s.push("energy values looked like a "+c+" scale and were rescaled to 0-10"),{tracks:a,name:r,sourceFormat:t,energyScale:c,warnings:s}}function Ce(e){for(var r=e.split(/\r\n|\r|\n/),t="",n=0;n<r.length;n++)if(r[n].trim()){t=r[n];break}var o=[0,","];return[",",";","	"].forEach(function(a){var i=t.split(a).length-1;i>o[0]&&(o=[i,a])}),o[1]}function De(e,r){var t=[],n="",o=[],a=!1,i=1,c=0,s=!1;function l(){o.push(n),t.push([i,o]),o=[],n="",s=!1}for(;c<e.length;){var u=e[c];if(a){if(u==='"'){if(e[c+1]==='"'){n+='"',c+=2;continue}a=!1,c++;continue}(u===`
`||u==="\r"&&e[c+1]!==`
`)&&i++,n+=u,c++;continue}if(u==='"'&&n===""&&!s){a=!0,s=!0,c++;continue}if(u===r){o.push(n),n="",s=!1,c++;continue}if(u==="\r"||u===`
`){u==="\r"&&e[c+1]===`
`&&c++,l(),i++,c++;continue}n+=u,c++}return(n!==""||o.length)&&l(),t}function Le(e,r,t){if(e=e.replace(/^﻿/,""),!e.trim())throw new M("CSV input is empty");for(var n=De(e,Ce(e)),o=0;o<n.length&&!n[o][1].some(function(u){return u.trim()});)o++;var a=o<n.length?n[o][1]:[],i=se(a),c=Pe.filter(function(u){return!(u in i)});if(c.length){var s=a.map(function(u){return u.trim()}).join(", ")||"nothing";throw new M("CSV header is missing required column(s): "+c.join(", ")+" (found: "+s+")")}var l=[];return n.slice(o+1).forEach(function(u){var h=u[1];if(h.some(function(m){return m.trim()})){var d={};Object.keys(i).forEach(function(m){var p=i[m][0];d[m]=p<h.length?h[p]:"",m==="duration"&&(d._durationHeader=i[m][1])}),l.push([u[0],d])}}),Q(l,r,"csv",t,"CSV contains no valid tracks")}function Ne(e,r,t){var n;try{n=JSON.parse(e)}catch(a){throw new M("invalid JSON: "+a.message)}if(n&&typeof n=="object"&&!Array.isArray(n)&&(r=String(n.name||n.title||r),n="tracks"in n?n.tracks:n.items),!Array.isArray(n))throw new M("JSON must be a list of tracks or an object with a 'tracks' list");var o=n.map(function(a,i){var c=i+1;if(!a||typeof a!="object"||Array.isArray(a)){var s=a===null?"NoneType":Array.isArray(a)?"list":typeof a=="string"?"str":typeof a=="number"?Number.isInteger(a)?"int":"float":typeof a=="boolean"?"bool":typeof a;return[c,new B(c,"expected a track object, got "+s)]}var l=Object.keys(a),u=se(l),h={};return Object.keys(u).forEach(function(d){var m=a[l[u[d][0]]];Array.isArray(m)&&(m=m.map(String).join(", ")),h[d]=m??"",d==="duration"&&(h._durationHeader=u[d][1])}),[c,h]});return Q(o,r,"json",t,"JSON contains no valid tracks")}function He(e,r,t){if(!e.trim())throw new M("text input is empty");var n=[];return e.split(/\r\n|\r|\n/).forEach(function(o,a){var i=a+1,c=o.trim();if(!(!c||c[0]==="#")){var s=c.split("|").map(function(h){return h.trim()});if(s.length!==4){n.push([i,new B(i,"expected 4 fields separated by '|' (Artist - Title | key | bpm | energy), got "+s.length)]);return}var l=s[0],u=l.indexOf(" - ");if(u<0){n.push([i,new B(i,"expected 'Artist - Title' but got '"+l+"'")]);return}n.push([i,{artist:l.slice(0,u).trim(),title:l.slice(u+3).trim(),key:s[1],bpm:s[2],energy:s[3]}])}}),Q(n,r,"text",t,"text input contains no valid tracks")}function le(e){var r=e.replace(/^﻿/,"").trim();if(r[0]==="["||r[0]==="{")return"json";var t=r.split(/\r\n|\r|\n/).filter(function(n){return n.trim()&&n.trim()[0]!=="#"}).slice(0,5);return t.length&&t.every(function(n){return n.split("|").length-1===3})?"text":"csv"}function Re(e,r,t,n){if(r=!r||r==="auto"?le(e):r,t=t||"Playlist",r==="csv")return Le(e,t,n);if(r==="json")return Ne(e,t,n);if(r==="text")return He(e,t,n);throw new M("unknown format '"+r+"' (use csv, json, text or auto)")}var D=[["<90",null,90],["90-100",90,100],["100-110",100,110],["110-120",110,120],["120-130",120,130],["130+",130,null]],Ve={compatible:1,energy_boost:.75,energy_drop:.75,clash:0};function L(e,r){return r?k(100*e/r,1):0}function N(e){var r=0;return e.forEach(function(t){r+=t}),r/e.length}function Ke(e){var r=e.slice().sort(function(n,o){return n-o}),t=r.length;return t%2?r[(t-1)/2]:(r[t/2-1]+r[t/2])/2}function Ie(e){var r=e.length,t={},n={};e.forEach(function(s){t[s.key.code]=(t[s.key.code]||0)+1,n[s.key.code]=s.key});var o=Object.keys(n).map(function(s){return n[s]}).sort(function(s,l){return ee(s)-ee(l)}),a=0;o.forEach(function(s){s.minor&&(a+=t[s.code])});var i=o.length?Math.max.apply(null,o.map(function(s){return t[s.code]})):0,c=o.filter(function(s){return t[s.code]===i});return{total:r,distinct:o.length,keys:o.map(function(s){return{key:s.code,name:s.name,mode:s.mode,count:t[s.code],percent:L(t[s.code],r)}}),major:{count:r-a,percent:L(r-a,r)},minor:{count:a,percent:L(a,r)},most_common:{key:c.length?c[0].code:null,name:c.length?c[0].name:null,count:i,tied_with:c.slice(1).map(function(s){return s.code})}}}function Ge(e){for(var r=0;r<D.length;r++){var t=D[r];if((t[1]===null||e>=t[1])&&(t[2]===null||e<t[2]))return t[0]}}function Je(e){var r=e.map(function(n){return n.bpm}),t={};return D.forEach(function(n){t[n[0]]=0}),r.forEach(function(n){t[Ge(n)]+=1}),{buckets:D.map(function(n){return{label:n[0],count:t[n[0]],percent:L(t[n[0]],r.length)}}),min:r.length?Math.min.apply(null,r):null,max:r.length?Math.max.apply(null,r):null,mean:r.length?k(N(r),2):null,median:r.length?k(Ke(r),2):null}}function We(e,r){for(var t=e.length,n=N(e),o=N(r),a=0,i=0,c=0,s=0;s<t;s++)a+=(e[s]-n)*(r[s]-o),i+=Math.pow(e[s]-n,2),c+=Math.pow(r[s]-o,2);return i===0||c===0?0:a/Math.pow(i*c,.5)}function Ue(e){if(e.length<2||Math.max.apply(null,e)-Math.min.apply(null,e)<2)return"flat";var r=We(e.map(function(t,n){return n}),e);return r>=.6?"rising":r<=-.6?"falling":"peak-and-valley"}function ze(e,r,t){if(!r.length)return"No tracks, so no energy curve.";var n=r.length;return e==="flat"?"Energy stays level (between "+g(Math.min.apply(null,r))+" and "+g(Math.max.apply(null,r))+") the whole way through.":e==="rising"?"Energy builds from "+g(r[0])+" to "+g(r[n-1])+" across the playlist.":e==="falling"?"Energy winds down from "+g(r[0])+" to "+g(r[n-1])+" across the playlist.":.25*n<=t&&t<.85*n&&r[0]<r[t]&&r[n-1]<r[t]?"An arc: energy climbs to a peak of "+g(r[t])+" at track "+(t+1)+" of "+n+", then eases off.":"Energy swings up and down rather than following one direction."}function ue(e,r){if(r===null)return null;var t=e[r];return{position:r+1,title:t.title,artist:t.artist,energy:t.energy}}function ce(e){for(var r=e.map(function(l){return l.energy}),t=[],n=1;n<e.length;n++)t.push({from_position:n,to_position:n+1,from:e[n-1].label,to:e[n].label,change:k(r[n]-r[n-1],2)});var o=t.filter(function(l){return l.change>0}).sort(function(l,u){return u.change-l.change||l.from_position-u.from_position}),a=t.filter(function(l){return l.change<0}).sort(function(l,u){return l.change-u.change||l.from_position-u.from_position}),i=null,c=null;r.forEach(function(l,u){(i===null||l>r[i])&&(i=u),(c===null||l<r[c])&&(c=u)});var s=e.length?Ue(r):"flat";return{points:e.map(function(l,u){return{position:u+1,title:l.title,artist:l.artist,energy:l.energy}}),shape:s,description:ze(s,r,i),mean:r.length?k(N(r),2):null,peak:ue(e,i),lowest:ue(e,c),biggest_rises:o.slice(0,3),biggest_drops:a.slice(0,3)}}function pe(e){var r=Math.abs(e);return r>10?"hard":r>6?"tricky":"ok"}function me(e,r,t){var n={ok:1,tricky:.5,hard:0}[pe(r)],o=Math.abs(t),a=o<=2?1:o<=4?.5:0;return .5*Ve[e]+.3*n+.2*a}function Qe(e,r,t){var n=W(e.key,r.key),o=k(r.bpm-e.bpm,2),a=k(r.energy-e.energy,2);return{position:t,from:e.label,to:r.label,from_key:e.key.code,to_key:r.key.code,category:n[0],rule:n[1],bpm_from:e.bpm,bpm_to:r.bpm,bpm_delta:o,tempo_flag:pe(o),energy_delta:a,score:k(me(n[0],o,a),3)}}function he(e){for(var r=[],t=0;t<e.length-1;t++)r.push(Qe(e[t],e[t+1],t+1));return r}function fe(e,r){return me(W(e.key,r.key)[0],r.bpm-e.bpm,r.energy-e.energy)}function j(e){if(e.length<2)return 100;for(var r=0,t=0;t<e.length-1;t++)r+=fe(e[t],e[t+1]);return k(100*r/(e.length-1))}function Xe(e){var r={compatible:0,energy_boost:0,energy_drop:0,clash:0},t={ok:0,tricky:0,hard:0};return e.forEach(function(n){r[n.category]+=1,t[n.tempo_flag]+=1}),{categories:r,tempo_flags:t,total:e.length}}var de=.3,H=.7,qe=.6,Ye=24;function X(e){var r=e.map(function(t){return t.energy});return[Math.min.apply(null,r),Math.max.apply(null,r)]}function Ze(e){var r=e.length;if(!r)return[];for(var t=X(e),n=[],o=0;o<r;o++){var a=r>1?o/(r-1):0,i=a<=H?a/H:1-(1-qe)*(a-H)/(1-H);n.push(t[0]+i*(t[1]-t[0]))}return n}function $e(e,r){if(e.length<2)return 0;var t=X(e),n=t[1]-t[0];if(n===0)return 0;var o=0;return e.forEach(function(a,i){o+=Math.abs(a.energy-r[i])}),o/(e.length*n)}function er(e,r,t){for(var n=X(e),o=n[1]-n[0]||1,a=[],i=[r],c=0;c<e.length;c++)c!==r&&a.push(c);for(;a.length;){for(var s=e[i[i.length-1]],l=i.length,u=-1,h=1/0,d=0;d<a.length;d++){var m=e[a[d]],p=1-fe(s,m)+de*Math.abs(m.energy-t[l])/o;p<h&&(h=p,u=d)}i.push(a[u]),a.splice(u,1)}return i}function ge(e,r){return j(e)-100*de*$e(e,r)}function rr(e){for(var r=e.length,t=[],n=0;n<r;n++)t.push(n);if(r<3)return t;var o=Ze(e),a=t.slice().sort(function(l,u){return e[l].energy-e[u].energy||l-u}).slice(0,Ye),i=j(e),c=t,s=ge(e,o);return a.forEach(function(l){var u=er(e,l,o),h=u.map(function(m){return e[m]});if(!(j(h)<i)){var d=ge(h,o);d>s+1e-9&&(c=u,s=d)}}),c}function ye(e){var r=rr(e),t=r.map(function(a){return e[a]}),n=j(e),o=j(t);return{order:r.map(function(a){return a+1}),tracks:r.map(function(a,i){var c=e[a];return{new_position:i+1,original_position:a+1,title:c.title,artist:c.artist,key:c.key.code,bpm:c.bpm,energy:c.energy}}),flow_before:n,flow_after:o,improvement:o-n,kept_original:r.every(function(a,i){return a===i}),energy_shape_after:ce(t).shape,transitions:he(t),method:"greedy Camelot walk with energy-arc target (see reorder.py)"}}function tr(e){var r=e.tracks,t=he(r),n=null;if(r.length&&r.every(function(a){return a.duration!==null})){var o=0;r.forEach(function(a){o+=a.duration}),n=k(o,1)}return{playlist:{name:e.name,source_format:e.sourceFormat,track_count:r.length,total_duration:n,energy_scale:e.energyScale,warnings:e.warnings.slice()},tracks:r.map(function(a,i){return{title:a.title,artist:a.artist,key:a.key.code,key_name:a.key.name,key_raw:a.keyRaw,bpm:a.bpm,energy:a.energy,duration:a.duration,genre:a.genre,position:i+1}}),keys:Ie(r),tempo:Je(r),energy:ce(r),transitions:t,transition_summary:Xe(t),flow_score:j(r),suggested_order:ye(r)}}var ve={compatible:["Compatible","good","\u2713"],energy_boost:["Energy boost","info","\u25B2"],energy_drop:["Energy drop","info","\u25BC"],clash:["Clash","critical","\u2715"]},be={ok:["Smooth","good","\u2713"],tricky:["Tricky","warning","!"],hard:["Hard jump","critical","\u2715"]};function y(e){return String(e).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#x27;")}function P(e){return(e>0?"+":"")+g(e)}function f(e){return k(e,1).toFixed(1)}function x(e){return k(e,2).toFixed(2)}function R(e,r){var t=r[e];return'<span class="pa-badge '+t[1]+'"><span aria-hidden="true">'+t[2]+"</span>"+y(t[0])+"</span>"}function nr(e){e=Math.round(e);var r=Math.floor(e/3600),t=Math.floor(e%3600/60),n=e%60,o=function(a){return(a<10?"0":"")+a};return r?r+":"+o(t)+":"+o(n):t+":"+o(n)}function ar(e,r,t,n,o,a){function i(h,d){var m=d*Math.PI/180;return[e+h*Math.sin(m),r-h*Math.cos(m)]}var c=i(n,o),s=i(n,a),l=i(t,a),u=i(t,o);return"M"+x(c[0])+","+x(c[1])+" A"+n+","+n+" 0 0 1 "+x(s[0])+","+x(s[1])+" L"+x(l[0])+","+x(l[1])+" A"+t+","+t+" 0 0 0 "+x(u[0])+","+x(u[1])+" Z"}function or(e){var r={};e.keys.forEach(function(l){r[l.key]=l});for(var t=Math.max.apply(null,[0].concat(e.keys.map(function(l){return l.count}))),n=160,o=160,a=[["B",102,150],["A",56,100]],i=['<svg class="pa-chart" viewBox="0 0 320 320" role="img" aria-label="Camelot wheel showing how many tracks are in each key">'],c=1;c<=12;c++){var s=c%12*30;a.forEach(function(l){var u=A(c,l[0]),h=r[u.code],d=h?h.count:0,m=d?Math.max(1,Math.min(7,Math.ceil(7*d/t))):0,p=(l[1]+l[2])/2,v=s*Math.PI/180,E=u.code+" \xB7 "+u.name+" \xB7 "+d+" track"+(d!==1?"s":"")+(h?" ("+h.percent+"%)":"");i.push('<g class="pa-wheel-g"><title>'+y(E)+'</title><path class="pa-wheel-seg c'+m+'" d="'+ar(n,o,l[1],l[2],s-15,s+15)+'"/><text class="pa-wheel-text t'+m+'" x="'+f(n+p*Math.sin(v))+'" y="'+f(o-p*Math.cos(v))+'">'+u.code+"</text></g>")})}return i.push('<text class="pa-wheel-center" x="'+n+'" y="'+(o-4)+'">inner: minor</text>'),i.push('<text class="pa-wheel-center" x="'+n+'" y="'+(o+12)+'">outer: major</text></svg>'),i.join("")}function ir(e){for(var r=e<=5?1:e<=10?2:e<=25?5:10,t=Math.ceil(e/r)*r,n=[],o=0;o<=t;o+=r)n.push(o);return n}function sr(e,r,t,n){var o=Math.min(4,t/2,n),a=r-n;return"M"+f(e)+","+f(r)+" L"+f(e)+","+f(a+o)+" Q"+f(e)+","+f(a)+" "+f(e+o)+","+f(a)+" L"+f(e+t-o)+","+f(a)+" Q"+f(e+t)+","+f(a)+" "+f(e+t)+","+f(a+o)+" L"+f(e+t)+","+f(r)+" Z"}function lr(e){var r=e.buckets,t=420,n=220,o=28,a=8,i=20,c=30,s=n-i-c,l=(t-o-a)/r.length,u=Math.max.apply(null,r.map(function(b){return b.count}))||1,h=ir(u),d=h[h.length-1],m=i+s,p=r.map(function(b){return b.label+" BPM: "+b.count}).join("; "),v=['<svg class="pa-chart" viewBox="0 0 '+t+" "+n+'" role="img" aria-label="Tempo histogram. '+y(p)+'">'];h.forEach(function(b){var S=m-s*b/d;v.push('<line class="'+(b===0?"pa-baseline":"pa-grid-line")+'" x1="'+o+'" x2="'+(t-a)+'" y1="'+f(S)+'" y2="'+f(S)+'"/>'),v.push('<text class="pa-axis-label" x="'+(o-6)+'" y="'+f(S+4)+'" text-anchor="end">'+b+"</text>")});var E=Math.min(24,l*.6);return r.forEach(function(b,S){var T=o+l*S+l/2,K=s*b.count/d;v.push('<g class="pa-bar-group"><title>'+y(b.label)+" BPM: "+b.count+" track"+(b.count!==1?"s":"")+" ("+b.percent+'%)</title><rect class="pa-bar-hit" x="'+f(T-l/2)+'" y="'+i+'" width="'+f(l)+'" height="'+s+'"/>'),b.count&&v.push('<path class="pa-bar" d="'+sr(T-E/2,m,E,K)+'"/><text class="pa-value-label" x="'+f(T)+'" y="'+f(m-K-6)+'" text-anchor="middle">'+b.count+"</text>"),v.push("</g>"),v.push('<text class="pa-axis-label" x="'+f(T)+'" y="'+(m+18)+'" text-anchor="middle">'+y(b.label)+"</text>")}),v.push("</svg>"),v.join("")}function we(e,r){r=r||"Energy per track in playlist order";var t=680,n=240,o=28,a=16,i=16,c=30,s=t-o-a,l=n-i-c,u=e.length,h=i+l;function d(w,_){return[o+(u>1?s*w/(u-1):s/2),h-l*_/10]}var m=e.map(function(w){return w.position+": "+g(w.energy)}).join(", "),p=['<svg class="pa-chart" viewBox="0 0 '+t+" "+n+'" role="img" aria-label="'+y(r)+" (track: energy out of 10). "+m+'">'];[0,2.5,5,7.5,10].forEach(function(w){var _=h-l*w/10;p.push('<line class="'+(w===0?"pa-baseline":"pa-grid-line")+'" x1="'+o+'" x2="'+(t-a)+'" y1="'+f(_)+'" y2="'+f(_)+'"/>'),p.push('<text class="pa-axis-label" x="'+(o-6)+'" y="'+f(_+4)+'" text-anchor="end">'+w+"</text>")});var v=e.map(function(w,_){return d(_,w.energy)});if(v.length){var E=v.map(function(w){return f(w[0])+","+f(w[1])}).join(" ");p.push('<polygon class="pa-area" points="'+f(v[0][0])+","+h+" "+E+" "+f(v[v.length-1][0])+","+h+'"/>'),p.push('<polyline class="pa-line" points="'+E+'"/>')}var b=e.map(function(w){return w.energy}),S=b.indexOf(Math.max.apply(null,b)),T=b.indexOf(Math.min.apply(null,b)),K=Math.max(1,Math.ceil(u/16));return e.forEach(function(w,_){var I=v[_][0],G=v[_][1],mr=w.artist?w.artist+" - "+w.title:w.title;if(p.push('<g class="pa-dot-group"><title>#'+w.position+" "+y(mr)+": energy "+g(w.energy)+'</title><circle class="pa-dot-hit" cx="'+f(I)+'" cy="'+f(G)+'" r="12"/><circle class="pa-dot" cx="'+f(I)+'" cy="'+f(G)+'" r="4.5"/></g>'),(_===S||_===T)&&u>1){var hr=_===S?G-12:Math.min(G+20,h-4),fr=_===0?"start":_===u-1?"end":"middle";p.push('<text class="pa-value-label" x="'+f(I)+'" y="'+f(hr)+'" text-anchor="'+fr+'">'+(_===S?"peak":"low")+" "+g(w.energy)+"</text>")}(_%K===0||_===u-1)&&p.push('<text class="pa-axis-label" x="'+f(I)+'" y="'+(h+18)+'" text-anchor="middle">'+w.position+"</text>")}),p.push("</svg>"),p.join("")}function q(e,r){return'<div class="pa-track">'+y(e)+'</div><div class="pa-artist">'+y(r)+"</div>"}function V(e,r,t){return'<div class="pa-tile"><p class="pa-tile-label">'+y(e)+'</p><p class="pa-tile-value">'+r+"</p>"+(t?'<p class="pa-tile-note">'+y(t)+"</p>":"")+"</div>"}var Y='<span class="pa-muted" style="font-size:16px">';function ur(e){var r=e.playlist,t=e.keys,n=e.tempo,o=e.energy,a=e.transition_summary,i=a.categories,c={};e.tracks.forEach(function(p){c[p.position]=[p.title,p.artist]});var s=[],l=[r.track_count+" tracks","imported from "+y(r.source_format)];r.total_duration&&l.push("running time "+nr(r.total_duration)),s.push('<header class="pa-header"><p class="pa-eyebrow">Playlist analysis</p><h1 class="pa-title">'+y(r.name)+'</h1><p class="pa-sub">'+l.join(" &middot; ")+"</p></header>"),r.warnings.length&&s.push('<div class="pa-warn" role="note"><strong>Import notes</strong><ul>'+r.warnings.map(function(p){return"<li>"+y(p)+"</li>"}).join("")+"</ul></div>"),s.push('<section class="pa-tiles" aria-label="Summary">'),s.push('<div class="pa-tile"><p class="pa-tile-label">Flow score</p><p class="pa-tile-value">'+e.flow_score+Y+'/100</span></p><div class="pa-score-bar" aria-hidden="true"><div class="pa-score-fill" style="width:'+e.flow_score+'%"></div></div><p class="pa-tile-note">'+i.compatible+" of "+a.total+" transitions compatible</p></div>"),s.push(V("Most common key",y(t.most_common.key||"-"),t.most_common.name||"")),s.push(V("Median tempo",g(n.median)+Y+" BPM</span>","range "+g(n.min)+"-"+g(n.max))),s.push(V("Energy shape",y(o.shape),"mean energy "+g(o.mean)+" / 10"));var u=e.suggested_order;s.push(V("Suggested order",u.flow_after+Y+"/100</span>",u.kept_original?"current order already best":P(u.improvement)+" vs current")),s.push("</section>");for(var h="",d=1;d<=7;d++)h+='<span class="pa-swatch" style="background:var(--seq-'+d+')"></span>';s.push('<section class="pa-card" aria-labelledby="pa-keys"><h2 id="pa-keys">Keys</h2><p class="pa-card-sub">'+t.distinct+" distinct keys &middot; major "+t.major.count+" ("+g(t.major.percent)+"%) &middot; minor "+t.minor.count+" ("+g(t.minor.percent)+'%). Darker segments hold more tracks; neighbours on the wheel mix smoothly.</p><div class="pa-grid-2"><div>'+or(t)+'<div class="pa-legend"><span>fewer</span>'+h+'<span>more tracks</span></div></div><div class="pa-table-wrap"><table class="pa-table"><thead><tr><th>Camelot</th><th>Key</th><th class="pa-num">Tracks</th><th class="pa-num">Share</th></tr></thead><tbody>'+t.keys.map(function(p){return"<tr><td>"+p.key+"</td><td>"+y(p.name)+'</td><td class="pa-num">'+p.count+'</td><td class="pa-num">'+g(p.percent)+"%</td></tr>"}).join("")+"</tbody></table></div></div></section>"),s.push('<section class="pa-card" aria-labelledby="pa-tempo"><h2 id="pa-tempo">Tempo</h2><p class="pa-card-sub">How many tracks fall in each BPM range.</p><ul class="pa-kpis"><li>min <strong>'+g(n.min)+"</strong></li><li>max <strong>"+g(n.max)+"</strong></li><li>mean <strong>"+g(n.mean)+"</strong></li><li>median <strong>"+g(n.median)+"</strong></li></ul>"+lr(n)+"</section>");var m=[];return o.peak&&(m.push("Peak: #"+o.peak.position+" "+y(o.peak.title)+" ("+g(o.peak.energy)+")"),m.push("Lowest: #"+o.lowest.position+" "+y(o.lowest.title)+" ("+g(o.lowest.energy)+")")),o.biggest_rises.slice(0,1).forEach(function(p){m.push("Biggest rise: "+p.from_position+"&rarr;"+p.to_position+" ("+P(p.change)+")")}),o.biggest_drops.slice(0,1).forEach(function(p){m.push("Biggest drop: "+p.from_position+"&rarr;"+p.to_position+" ("+P(p.change)+")")}),s.push('<section class="pa-card" aria-labelledby="pa-energy"><h2 id="pa-energy">Energy curve</h2><p class="pa-card-sub">Shape: <strong>'+y(o.shape)+"</strong>. "+y(o.description)+"</p>"+we(o.points)+'<ul class="pa-notes">'+m.map(function(p){return"<li>"+p+"</li>"}).join("")+"</ul></section>"),s.push('<section class="pa-card" aria-labelledby="pa-trans"><h2 id="pa-trans">Transitions</h2><p class="pa-card-sub">'+i.compatible+" compatible &middot; "+i.energy_boost+" energy boost &middot; "+i.energy_drop+" energy drop &middot; "+i.clash+" clash &middot; "+a.tempo_flags.tricky+" tricky and "+a.tempo_flags.hard+' hard tempo jumps</p><div class="pa-table-wrap"><table class="pa-table"><thead><tr><th class="pa-num">#</th><th>From</th><th>To</th><th class="pa-num">Keys</th><th>Harmony</th><th class="pa-num">BPM &Delta;</th><th>Tempo</th><th class="pa-num">Energy &Delta;</th><th class="pa-num">Score</th></tr></thead><tbody>'+e.transitions.map(function(p){var v=c[p.position],E=c[p.position+1];return'<tr><td class="pa-num pa-muted">'+p.position+"&rarr;"+(p.position+1)+"</td><td>"+q(v[0],v[1])+"</td><td>"+q(E[0],E[1])+'</td><td class="pa-num">'+y(p.from_key)+" &rarr; "+y(p.to_key)+"</td><td>"+R(p.category,ve)+'<div class="pa-artist">'+y(p.rule)+'</div></td><td class="pa-num">'+P(p.bpm_delta)+"</td><td>"+R(p.tempo_flag,be)+'</td><td class="pa-num">'+P(p.energy_delta)+'</td><td class="pa-num">'+k(p.score*100)+"</td></tr>"}).join("")+"</tbody></table></div></section>"),s.push('<section class="pa-card" aria-labelledby="pa-order"><h2 id="pa-order">Suggested order</h2>'),u.kept_original?s.push('<p class="pa-card-sub">The current order already scores best ('+u.flow_before+"/100). No reordering suggested.</p></section>"):(s.push('<p class="pa-card-sub">Flow score <strong>'+u.flow_before+"</strong> &rarr; <strong>"+u.flow_after+"</strong> ("+P(u.improvement)+"). Energy shape becomes <strong>"+y(u.energy_shape_after)+"</strong>. Same tracks, each used exactly once.</p>"),s.push(we(u.tracks.map(function(p){return{position:p.new_position,title:p.title,artist:p.artist,energy:p.energy}}),"Energy curve in the suggested order")),s.push('<div class="pa-table-wrap"><table class="pa-table"><thead><tr><th class="pa-num">New</th><th class="pa-num">Was</th><th>Track</th><th class="pa-num">Key</th><th class="pa-num">BPM</th><th class="pa-num">Energy</th><th>Into next</th></tr></thead><tbody>'),u.tracks.forEach(function(p,v){var E=u.transitions[v],b=E?R(E.category,ve)+" "+R(E.tempo_flag,be):'<span class="pa-muted">end</span>';s.push('<tr><td class="pa-num">'+p.new_position+'</td><td class="pa-num pa-muted">'+p.original_position+"</td><td>"+q(p.title,p.artist)+'</td><td class="pa-num">'+p.key+'</td><td class="pa-num">'+g(p.bpm)+'</td><td class="pa-num">'+g(p.energy)+"</td><td>"+b+"</td></tr>")}),s.push("</tbody></table></div></section>")),s.join("")}var cr={"sunset-drive.csv":String.raw`#,Title,Artist,Key,BPM,Energy,Duration,Genre,Added By
1,Golden Hour Overture,The Low Tides,C major,98,3,3:52,Downtempo,sam
2,Coastline Static,Mara Vey,Am,100,4,4:10,Chillwave,sam
3,Paper Lanterns,Juniper Atlas,9A,102,4,3:41,Indie Electronic,jo
4,Mile Marker 9,Halcyon Freight,E minor,104,5,4:25,Nu-Disco,sam
5,Saltwater Radio,The Low Tides,10A,106,6,3:58,Nu-Disco,jo
6,Neon Gulls,"Pocket Satellites, Ivo Brandt",D major,108,6,4:02,Synthpop,sam
7,Overpass Bloom,Mara Vey,11B,110,7,3:47,,jo
8,Long Shadows,Kite Orchard,F#m,112,8,4:33,Deep House,sam
9,Heat Shimmer,Juniper Atlas,11A,114,9,5:01,Deep House,sam
10,Tailwind Chorus,Pocket Satellites,C# minor,116,8,4:12,"House, Vocal",jo
11,Dusk Lane,Halcyon Freight,12B,114,7,3:55,Nu-Disco,sam
12,Afterglow Exit,Kite Orchard,12A,110,6,4:18,Chillwave,jo
13,Streetlight Hymn,The Low Tides,F# minor,106,5,3:36,Downtempo,sam
14,Last Light Home,Mara Vey,A,102,4,4:44,Downtempo,sam
`,"mixed-bag.json":String.raw`{
  "name": "Mixed Bag",
  "tracks": [
    {
      "title": "Static Bloom",
      "artist": "Velvet Arcade",
      "key": "Am",
      "bpm": 124,
      "energy": 6,
      "duration_ms": 214000,
      "genre": "Electro Pop",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Thunder in Aisle Five",
      "artist": "The Cardboard Kings",
      "key": "B minor",
      "bpm": 130,
      "energy": 8,
      "duration_ms": 187000,
      "genre": "Garage Rock",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Lullaby for Robots",
      "artist": "Nina Okafor-Lind",
      "key": "F# minor",
      "bpm": 88,
      "energy": 2,
      "duration_ms": 262000,
      "genre": "Ambient",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Disco Ferry",
      "artist": "Glass Pelican",
      "key": "8B",
      "bpm": 126,
      "energy": 9,
      "duration_ms": 231000,
      "genre": "Disco",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Rain on Tin",
      "artist": "Moss & Marrow",
      "key": "Bbm",
      "bpm": 76,
      "energy": 3,
      "duration_ms": null,
      "genre": null,
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Sprint Club",
      "artist": "Hyperlane",
      "key": "10A",
      "bpm": 140,
      "energy": 9,
      "duration_ms": 198000,
      "genre": "Drum & Bass",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Window Seat",
      "artist": "Moss & Marrow",
      "key": "G",
      "bpm": 100,
      "energy": 4,
      "duration_ms": 243000,
      "genre": "Folk",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Bassline Bakery",
      "artist": "Velvet Arcade",
      "key": "9A",
      "bpm": 128,
      "energy": 7,
      "duration_ms": 276000,
      "genre": "House",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Copper Moon",
      "artist": "Ana Lisboa Trio",
      "key": "C#m",
      "bpm": 118,
      "energy": 5,
      "duration_ms": 301000,
      "genre": "Jazz",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Hyperdrive Picnic",
      "artist": "Hyperlane",
      "key": "6B",
      "bpm": 132,
      "energy": 8,
      "duration_ms": 209000,
      "genre": "Electro",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Slow Orbit",
      "artist": "Nina Okafor-Lind",
      "key": "D minor",
      "bpm": 84,
      "energy": 3,
      "duration_ms": 288000,
      "genre": "Ambient",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Fever Ladder",
      "artist": "Glass Pelican",
      "key": "10B",
      "bpm": 122,
      "energy": 8,
      "duration_ms": 226000,
      "genre": "Disco",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Quiet Engine",
      "artist": "The Cardboard Kings",
      "key": "6A",
      "bpm": 114,
      "energy": 5,
      "duration_ms": 239000,
      "genre": "Indie Rock",
      "album": "Fictional Sampler Vol. 1"
    },
    {
      "title": "Night Bus Anthem",
      "artist": "Velvet Arcade",
      "key": "8A",
      "bpm": 126,
      "energy": 7,
      "duration_ms": 254000,
      "genre": "House",
      "album": "Fictional Sampler Vol. 1"
    }
  ]
}
`},pr={parseKey:$,classifyKeys:W,parse:Re,detectFormat:le,analyze:tr,flowScore:j,suggestOrder:ye,renderBody:ur,EXAMPLES:cr,PlaylistParseError:M,KeyParseError:F};typeof J<"u"&&J.exports&&(J.exports=pr)})({});var vr=J.exports;export{vr as default};
