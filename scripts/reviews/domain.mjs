// Shared input validation. Plain text only; no generated scripts or remote fetches.
export function youtubeId(value){
 if(typeof value!=='string'||value.length>1000)return null;
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
 const host=u.hostname.toLowerCase();let id;
 if(host==='youtu.be'){if(u.pathname.split('/').length!==2)return null;id=u.pathname.slice(1);}
 else if(['youtube.com','www.youtube.com','m.youtube.com'].includes(host)){
  if(u.pathname==='/watch')id=u.searchParams.get('v');
  else{const m=u.pathname.match(/^\/(shorts|embed)\/([\w-]{11})\/?$/);id=m?.[2];}
 }else return null;
 return /^[\w-]{11}$/.test(id??'')?id:null;
 }catch{return null;}
}
export function imageUrl(value){
 if(value==='')return '';
 if(typeof value!=='string'||value.length>1000)throw Error('Image URL is too long.');
 if(/^\/images\/[a-zA-Z0-9_./-]+$/.test(value)&&!value.includes('..'))return value;
 try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname))return u.href;}catch{}
 throw Error('Use an HTTPS image URL or an existing /images/ asset.');
}
function text(value,max,label,min=0){if(typeof value!=='string'||value.trim().length<min||value.length>max)throw Error(`${label} must contain ${min}–${max} characters.`);return value.trim();}
export function reviewDraft(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Review fields are required.');
 const url=text(input.videoUrl,1000,'Video URL'),videoId=url?youtubeId(url):'';
 if(url&&!videoId)throw Error('Use a supported HTTPS YouTube watch, Shorts or youtu.be URL.');
 return {title:text(input.title,140,'Title',3),description:text(input.description,2000,'Description'),script:text(input.script,12000,'Script'),videoId,thumbnail:imageUrl(text(input.thumbnail,1000,'Thumbnail')),demoVideo:false};
}
export function presenterProfile(input){if(!input||typeof input!=='object')throw Error('Presenter fields are required.');return{name:text(input.name,80,'Presenter name',1),description:text(input.description,600,'Presenter introduction'),image:imageUrl(text(input.image,1000,'Presenter image'))};}
