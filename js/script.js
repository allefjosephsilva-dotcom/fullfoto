// Main script for public site — IndexedDB wrapper + UI
const DB_NAME = 'allef_photos_v1';
const STORE = 'photos';

function openDB(){
  return new Promise((res, rej)=>{
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if(!db.objectStoreNames.contains(STORE)){
        const s = db.createObjectStore(STORE, {keyPath:'id', autoIncrement:true});
        s.createIndex('created','created',{unique:false});
      }
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function addPhoto(obj){
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction(STORE,'readwrite');
    const store = tx.objectStore(STORE);
    store.add(obj);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
  });
}

async function getAllPhotos(){
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction(STORE,'readonly');
    const store = tx.objectStore(STORE);
    const req = store.getAll();
    req.onsuccess = ()=> res(req.result.sort((a,b)=>b.created - a.created));
    req.onerror = ()=> rej(req.error);
  });
}

async function updatePhoto(id, patch){
  const db = await openDB();
  return new Promise((res, rej)=>{
    const tx = db.transaction(STORE,'readwrite');
    const store = tx.objectStore(STORE);
    const req = store.get(id);
    req.onsuccess = () => {
      const obj = req.result;
      Object.assign(obj, patch);
      store.put(obj);
      tx.oncomplete = ()=> res(true);
    };
    req.onerror = ()=> rej(req.error);
  });
}

function parseGooglePhotosUrl(url){
  // Try to extract direct image link heuristically.
  // If it's already an image URL (ends with jpg/png/webp) return as-is.
  try{
    const u = new URL(url);
    if(/\.(jpg|jpeg|png|webp|gif)(\?.*)?$/.test(u.pathname)) return url;
    // Google Photos share links often contain 'photo' and 'googleusercontent.com'
    // Try to replace 'photo?fbid=' patterns by '=s0' or use 'raw' parameter.
    // Fallback: return the original link and hope the browser can fetch it.
    return url;
  }catch(e){
    return url;
  }
}

function renderGallery(photos){
  const gallery = document.getElementById('gallery');
  gallery.innerHTML = '';
  const tpl = document.getElementById('photo-template');
  photos.forEach(p=>{
    const node = tpl.content.cloneNode(true);
    const img = node.querySelector('.photo-img');
    img.src = p.url;
    img.alt = p.title || 'Foto';
    const likeBtn = node.querySelector('.like-btn');
    const likeCount = node.querySelector('.like-count');
    likeCount.textContent = p.likes||0;
    likeBtn.onclick = async () => {
      await updatePhoto(p.id, {likes:(p.likes||0)+1});
      loadAndRender();
    };
    const shareBtn = node.querySelector('.share-btn');
    shareBtn.onclick = () => {
      navigator.clipboard?.writeText(location.origin + location.pathname + '?photo=' + p.id);
      shareBtn.textContent = '🔗✔';
      setTimeout(()=> shareBtn.textContent='🔗',1200);
    };
    const details = node.querySelector('details');
    const commentsList = node.querySelector('.comments-list');
    const commentInput = node.querySelector('.comment-input');
    const commentSend = node.querySelector('.comment-send');
    const commentCount = node.querySelector('.comment-count');
    (p.comments||[]).forEach(c=>{
      const el = document.createElement('div'); el.textContent = c; commentsList.appendChild(el);
    });
    commentCount.textContent = (p.comments||[]).length;
    commentSend.onclick = async ()=>{
      const txt = commentInput.value.trim();
      if(!txt) return;
      const arr = p.comments||[];
      arr.push(txt);
      await updatePhoto(p.id, {comments:arr});
      loadAndRender();
    };
    img.onclick = ()=> openLightbox(p);
    gallery.appendChild(node);
  });
}

function openLightbox(p){
  const lb = document.getElementById('lightbox');
  const lbimg = document.getElementById('lb-img');
  const lbmeta = document.getElementById('lb-meta');
  lbimg.src = p.url;
  lbmeta.textContent = p.title || '';
  lb.classList.add('show');
  lb.setAttribute('aria-hidden','false');
}

document.addEventListener('DOMContentLoaded', ()=>{
  document.getElementById('toggle-theme').addEventListener('click', ()=>{
    document.body.classList.toggle('theme-light');
    document.body.classList.toggle('theme-dark');
    localStorage.setItem('site_theme', document.body.classList.contains('theme-light') ? 'light' : 'dark');
  });
  document.getElementById('lb-close').addEventListener('click', ()=>{
    const lb = document.getElementById('lightbox');
    lb.classList.remove('show');
    lb.setAttribute('aria-hidden','true');
  });

  async function applySettings(){
    const s = localStorage.getItem('site_settings');
    if(s){
      try{
        const cfg = JSON.parse(s);
        document.getElementById('site-title').textContent = cfg.title || 'Allef PhotoShow';
        document.getElementById('site-desc').textContent = cfg.desc || 'Galeria pública de fotografias';
        const hero = document.getElementById('hero');
        if(cfg.bg) hero.style.backgroundImage = `url("${cfg.bg}")`;
      }catch(e){}
    }
    const theme = localStorage.getItem('site_theme') || 'dark';
    document.body.classList.toggle('theme-light', theme==='light');
    document.body.classList.toggle('theme-dark', theme!=='light');
  }

  async function loadAndRender(){
    const photos = await getAllPhotos();
    renderGallery(photos);
  }

  applySettings();
  loadAndRender();

  // If a query param '?photo=id' exists, open lightbox for it after load.
  const params = new URLSearchParams(location.search);
  if(params.has('photo')){
    const id = Number(params.get('photo'));
    getAllPhotos().then(list=>{
      const p = list.find(x=>x.id===id);
      if(p) openLightbox(p);
    });
  }
});
