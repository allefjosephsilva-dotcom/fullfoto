// Admin panel script — manage settings and photos (IndexedDB)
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
async function addPhoto(obj){ const db = await openDB(); return new Promise((res, rej)=>{ const tx = db.transaction(STORE,'readwrite'); const store = tx.objectStore(STORE); store.add(obj); tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error); }); }
async function getAllPhotos(){ const db = await openDB(); return new Promise((res, rej)=>{ const tx = db.transaction(STORE,'readonly'); const store = tx.objectStore(STORE); const req = store.getAll(); req.onsuccess = ()=> res(req.result.sort((a,b)=>b.created - a.created)); req.onerror = ()=> rej(req.error); }); }
async function deletePhoto(id){ const db = await openDB(); return new Promise((res, rej)=>{ const tx = db.transaction(STORE,'readwrite'); const store = tx.objectStore(STORE); store.delete(id); tx.oncomplete = ()=> res(true); tx.onerror = ()=> rej(tx.error); }); }
async function clearPhotos(){ const db = await openDB(); return new Promise((res, rej)=>{ const tx = db.transaction(STORE,'readwrite'); const store = tx.objectStore(STORE); store.clear(); tx.oncomplete = ()=> res(true); tx.onerror = ()=> rej(tx.error); }); }

function parseGooglePhotosUrl(url){ try{ const u = new URL(url); if(/\.(jpg|jpeg|png|webp|gif)(\?.*)?$/.test(u.pathname)) return url; return url; }catch(e){ return url; } }

document.addEventListener('DOMContentLoaded', async ()=>{
  const photoUrl = document.getElementById('photo-url');
  const photoTitle = document.getElementById('photo-title');
  const adminGallery = document.getElementById('admin-gallery');

  async function refreshList(){
    adminGallery.innerHTML = '';
    const list = await getAllPhotos();
    list.forEach(p=>{
      const el = document.createElement('div');
      el.className = 'admin-item';
      el.innerHTML = `<img src="${p.url}" alt=""><div class="admin-item-meta"><div>${p.title||''}</div><div class="admin-item-actions"><button data-id="${p.id}" class="del">Remover</button></div></div>`;
      adminGallery.appendChild(el);
    });
    adminGallery.querySelectorAll('.del').forEach(b=>{
      b.addEventListener('click', async (e)=>{
        const id = Number(e.target.dataset.id);
        await deletePhoto(id);
        refreshList();
      });
    });
  }

  document.getElementById('add-photo').addEventListener('click', async ()=>{
    const url = photoUrl.value.trim();
    if(!url) return alert('Cole a URL da foto do Google Fotos.');
    const parsed = parseGooglePhotosUrl(url);
    const obj = {url: parsed, title: photoTitle.value.trim(), created: Date.now(), likes:0, comments:[]};
    await addPhoto(obj);
    photoUrl.value = ''; photoTitle.value = '';
    refreshList();
  });

  document.getElementById('clear-photos').addEventListener('click', async ()=>{
    if(confirm('Remover todas as fotos?')){ await clearPhotos(); refreshList(); }
  });

  // Settings
  const inTitle = document.getElementById('admin-title');
  const inDesc = document.getElementById('admin-desc');
  const inBg = document.getElementById('bg-url');

  function loadSettings(){
    const s = localStorage.getItem('site_settings');
    if(s){
      const cfg = JSON.parse(s);
      inTitle.value = cfg.title||'Allef PhotoShow';
      inDesc.value = cfg.desc||'Galeria pública de fotografias';
      inBg.value = cfg.bg||'';
    }
  }
  document.getElementById('save-settings').addEventListener('click', ()=>{
    const cfg = {title: inTitle.value||'Allef PhotoShow', desc: inDesc.value||'Galeria pública de fotografias', bg: inBg.value||''};
    localStorage.setItem('site_settings', JSON.stringify(cfg));
    alert('Configurações salvas. Abra a página pública para ver as alterações.');
  });
  document.getElementById('reset-settings').addEventListener('click', ()=>{
    if(confirm('Resetar configurações do site?')){ localStorage.removeItem('site_settings'); loadSettings(); alert('Configurações resetadas.'); }
  });

  // Password (simple local)
  const passInput = document.getElementById('admin-pass');
  document.getElementById('save-pass').addEventListener('click', ()=>{
    const p = passInput.value.trim();
    if(!p) return alert('Digite uma senha.');
    localStorage.setItem('admin_pass', p);
    alert('Senha salva localmente.');
    passInput.value = '';
  });
  document.getElementById('logout').addEventListener('click', ()=>{
    if(confirm('Limpar senha do painel?')){ localStorage.removeItem('admin_pass'); alert('Senha removida.'); }
  });

  loadSettings();
  refreshList();
});
