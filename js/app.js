const GAS_API_URL='https://script.googleusercontent.com/macros/echo?user_content_key=AYwcFurPSmwGwjKtLe9HZ2XaPvcV13EfNbsoVSX2i7BEEywKEZxPbYg6OhPf6WRYzr9loi5zjs81K4hc-gkxhrdK1ucIDtB03uU0Xth-5LGPUegHJubjnHaLnyitjchYZwJdHojIcX18JlSfF5etlGEay2h2B6iPmSd-BGTeJkcZkGzpyc1NGAU1kDWXUIgJCFk79rY2zXUhtNvM2IDQutjSkxi_DanMHQs22v3gOBsPQCF26zm-wv2k19OFuTM7LVVwpRQBoAsDZDixY4elGff1HAnn7FujFg&lib=M_Nga8r2uo6dtpi1pfR_tPOXi5dybRMVt';
const State={configured:false,spreadsheetUrl:'',spreadsheetName:'',config:{},kerusakan:[],penerimaan:[],filter:'all',activePrint:null,activeQR:null};
const Utils={
  esc:s=>{const a=String.fromCharCode(38),m={'\x26':a+'amp;','\x3c':a+'lt;','\x3e':a+'gt;','\x22':a+'quot;','\x27':a+'#39;'};return String(s==null?'':s).replace(/[\x26\x3c\x3e\x22\x27]/g,c=>m[c]);},
  todayISO:()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);},
  formatDateID:iso=>{if(!iso)return'-';const p=String(iso).slice(0,10).split('-');if(p.length!==3)return iso;const b=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];return`${parseInt(p[2],10)} ${b[parseInt(p[1],10)-1]||p[1]} ${p[0]}`;},
  formatRupiah:v=>'Rp'+(parseInt(String(v||'0').replace(/[^\d]/g,''),10)||0).toLocaleString('id-ID'),
  normSN:s=>String(s||'').trim().toUpperCase(),
  toast:(msg,type='info')=>{const el=document.createElement('div');el.className=`toast ${type}`;el.textContent=msg;document.getElementById('toast-container').appendChild(el);setTimeout(()=>el.remove(),3800);},
  loading:(show,txt='Memproses...')=>{document.getElementById('loader-text').textContent=txt;document.getElementById('global-loader').classList.toggle('hidden',!show);}
};
const PWA={
  promptEvt:null,
  init(){
    window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();this.promptEvt=e;document.querySelectorAll('.pwa-install-btn').forEach(b=>b.classList.remove('hidden'));});
    window.addEventListener('appinstalled',()=>{this.promptEvt=null;document.querySelectorAll('.pwa-install-btn').forEach(b=>b.classList.add('hidden'));Utils.toast('SkyBA berhasil diinstall','success');});
    if('serviceWorker'in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{});});}
  },
  async install(){if(!this.promptEvt)return;this.promptEvt.prompt();await this.promptEvt.userChoice;this.promptEvt=null;document.querySelectorAll('.pwa-install-btn').forEach(b=>b.classList.add('hidden'));}
};
const Sound={
  ctx:null,muted:false,
  unlock(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!this.ctx)this.ctx=new AC();if(this.ctx.state==='suspended')this.ctx.resume();}catch(e){}},
  beep(){
    if(this.muted)return;
    try{
      this.unlock();if(!this.ctx)return;
      const now=this.ctx.currentTime,play=(freq,start,dur)=>{const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type='sine';o.frequency.setValueAtTime(freq,start);g.gain.setValueAtTime(0.001,start);g.gain.exponentialRampToValueAtTime(0.22,start+0.012);g.gain.exponentialRampToValueAtTime(0.001,start+dur);o.connect(g);g.connect(this.ctx.destination);o.start(start);o.stop(start+dur+0.02);};
      play(1320,now,0.085);play(1760,now+0.09,0.12);
      if(navigator.vibrate)navigator.vibrate(70);
    }catch(e){}
  },
  toggleMute(){this.muted=!this.muted;this.renderBtn();Utils.toast(this.muted?'Suara scan dimatikan':'Suara scan aktif','info');},
  renderBtn(){const b=document.getElementById('btn-mute-sound');if(!b)return;b.innerHTML=this.muted?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';}
};
const Api={
  async run(fn,...args){
    if(!GAS_API_URL||GAS_API_URL.includes('GANTI_ID_DEPLOY_KAMU'))throw new Error('Isi GAS_API_URL di baris 1 file js/app.js terlebih dahulu.');
    const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),20000);
    try{
      const res=await fetch(GAS_API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:fn,args}),redirect:'follow',signal:ctrl.signal});
      const j=await res.json();
      if(!j.ok)throw new Error(j.error||'Gagal memproses di server GAS.');
      return j.data;
    }catch(e){
      throw new Error(e.name==='AbortError'?'Koneksi ke server GAS timeout (20d).':(e.message||'Gagal terhubung ke GAS API.'));
    }finally{clearTimeout(t);}
  }
};
const Router={go:v=>{LiveCam.stop();document.querySelectorAll('.view').forEach(e=>e.classList.remove('active'));const t=document.getElementById(`view-${v}`);if(t)t.classList.add('active');document.querySelectorAll('.nav-item,.bnav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===v));if(v==='tracking')Tracking.render();window.scrollTo({top:0,behavior:'smooth'});}};
const Modals={open:id=>document.getElementById(id).classList.remove('hidden'),close:id=>document.getElementById(id).classList.add('hidden')};
const LiveCam={
  stream:null,timer:null,reader:null,torchOn:false,active:false,targetId:'hub-sn-input',ctx:'hub',closeAfter:false,
  openFor(targetId,ctx){
    Sound.unlock();
    document.getElementById('hub-sn-input').value='';
    document.getElementById('hub-scan-panel').classList.add('hidden');
    document.getElementById('hub-result').innerHTML='<div class="empty-state">Arahkan kamera ke Barcode / Stiker QR untuk mengisi Nomor Seri otomatis.</div>';
    Modals.open('modal-scan-hub');
    this.start(targetId,ctx,true);
  },
  async start(targetId='hub-sn-input',ctx='hub',closeAfter=false){
    Sound.unlock();this.stop();
    this.targetId=targetId;this.ctx=ctx;this.closeAfter=closeAfter;this.active=true;
    const wrap=document.getElementById('live-cam-wrap'),vid=document.getElementById('live-cam-video'),st=document.getElementById('live-cam-status'),torchBtn=document.getElementById('btn-cam-torch');
    wrap.classList.remove('hidden','flash-ok');torchBtn.classList.add('hidden');torchBtn.classList.remove('on');
    st.textContent='Meminta izin kamera...';
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
      wrap.classList.add('hidden');this.active=false;
      Utils.toast('Kamera live butuh HTTPS/localhost. Gunakan tombol Foto OCR.','error');return;
    }
    try{
      try{this.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});}
      catch(e1){this.stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false});}
      if(!this.active){this.stop();return;}
      vid.srcObject=this.stream;await vid.play();
      const track=this.stream.getVideoTracks()[0];
      if(track&&track.getCapabilities&&track.getCapabilities().torch){torchBtn.classList.remove('hidden');}
      st.textContent='Arahkan QR / Barcode ke dalam kotak';
      if('BarcodeDetector'in window){
        const det=new BarcodeDetector({formats:['qr_code','code_128','code_39','code_93','ean_13','data_matrix']});
        this.timer=setInterval(async()=>{
          if(!this.active||vid.readyState<2)return;
          try{const codes=await det.detect(vid);if(codes&&codes[0]&&codes[0].rawValue)this.onDetect(codes[0].rawValue);}catch(e){}
        },160);
      }else{
        st.textContent='Memuat mesin scan kamera...';
        await Scanner.loadLib('https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js',()=>!!window.ZXing);
        if(!this.active)return;
        st.textContent='Arahkan QR / Barcode ke dalam kotak';
        this.reader=new ZXing.BrowserMultiFormatReader();
        this.reader.decodeFromStream(this.stream,vid,(res)=>{if(this.active&&res&&res.getText)this.onDetect(res.getText());});
      }
    }catch(err){
      wrap.classList.add('hidden');this.active=false;
      const msg=err.name==='NotAllowedError'?'Izin kamera diblokir. Klik ikon gembok di address bar lalu ubah Kamera ke Izinkan.':(err.name==='NotFoundError'?'Kamera tidak ditemukan di perangkat ini.':(err.name==='NotReadableError'?'Kamera sedang dipakai aplikasi lain.':err.message));
      Utils.toast(msg,'error');
    }
  },
  onDetect(raw){
    if(!this.active)return;
    const clean=String(raw||'').trim().toUpperCase().replace(/^SKYBA:/i,'');
    if(!clean)return;
    this.active=false;Sound.beep();
    const wrap=document.getElementById('live-cam-wrap');wrap.classList.add('flash-ok');
    document.getElementById('live-cam-status').textContent='Terbaca: '+clean;
    setTimeout(()=>{
      this.stop();
      Scanner.apply(this.targetId,clean,this.ctx);
      Utils.toast('Scan berhasil: '+clean,'success');
      if(this.closeAfter)Modals.close('modal-scan-hub');
    },220);
  },
  async toggleTorch(){
    if(!this.stream)return;const track=this.stream.getVideoTracks()[0];if(!track)return;
    try{this.torchOn=!this.torchOn;await track.applyConstraints({advanced:[{torch:this.torchOn}]});document.getElementById('btn-cam-torch').classList.toggle('on',this.torchOn);}
    catch(e){Utils.toast('Flash tidak didukung perangkat ini','error');}
  },
  stop(){
    this.active=false;this.torchOn=false;
    if(this.timer){clearInterval(this.timer);this.timer=null;}
    if(this.reader){try{this.reader.reset();}catch(e){}this.reader=null;}
    if(this.stream){this.stream.getTracks().forEach(t=>t.stop());this.stream=null;}
    const vid=document.getElementById('live-cam-video');if(vid)vid.srcObject=null;
    const wrap=document.getElementById('live-cam-wrap');if(wrap)wrap.classList.add('hidden');
  }
};
const Scanner={
  loadLib(src,check){return new Promise((res,rej)=>{if(check())return res();const s=document.createElement('script');s.src=src;s.onload=()=>res();s.onerror=()=>rej(new Error('Gagal memuat library eksternal.'));document.head.appendChild(s);});},
  async handleFile(inp,targetId,panelId,ctx){
    Sound.unlock();LiveCam.stop();
    const file=inp.files&&inp.files[0];if(!file)return;
    const panel=document.getElementById(panelId);panel.classList.remove('hidden');panel.innerHTML='<div class="scan-row"><span>Memproses foto (QR/Barcode & OCR)...</span></div>';
    try{
      const dataUrl=await this.readDataURL(file),img=await this.loadImg(dataUrl),bc=await this.tryBarcode(img);
      if(bc){
        const clean=bc.trim().toUpperCase().replace(/^SKYBA:/i,'');Sound.beep();this.apply(targetId,clean,ctx);
        panel.innerHTML=`<div class="scan-row"><img src="${dataUrl}" class="scan-thumb" alt="S/N"><div><strong>QR/Barcode terdeteksi: <span class="mono-pill">${Utils.esc(clean)}</span></strong><div style="color:var(--text-soft)">Bisa diedit manual jika perlu.</div></div></div>`;
        Utils.toast('QR/Barcode S/N terdeteksi','success');return;
      }
      panel.innerHTML=`<div class="scan-row"><img src="${dataUrl}" class="scan-thumb" alt="S/N"><div><strong>Barcode tidak terbaca.</strong> Menjalankan OCR teks stiker...</div></div>`;
      const ocrText=await this.tryOCR(this.preprocess(img)),cands=this.extractCandidates(ocrText);
      if(cands.length){
        Sound.beep();this.apply(targetId,cands[0],ctx);
        const chips=cands.map(c=>`<button type="button" class="scan-chip" onclick="Scanner.pick('${targetId}','${Utils.esc(c)}','${ctx}')">${Utils.esc(c)}</button>`).join('');
        panel.innerHTML=`<div class="scan-row"><img src="${dataUrl}" class="scan-thumb" alt="S/N"><div><strong>Hasil OCR ditemukan.</strong> Klik kandidat atau koreksi manual:<div class="scan-chips">${chips}</div></div></div>`;
        Utils.toast('Teks S/N terdeteksi via OCR','success');
      }else{
        panel.innerHTML=`<div class="scan-row"><img src="${dataUrl}" class="scan-thumb" alt="S/N"><div><strong>S/N belum terbaca jelas.</strong> Foto lebih dekat atau ketik manual.</div></div>`;
        Utils.toast('Pola S/N tidak jelas, silakan ketik manual','error');
      }
    }catch(e){panel.innerHTML=`<div>Gagal memproses gambar: ${Utils.esc(e.message)}. Silakan ketik manual.</div>`;}
    finally{inp.value='';}
  },
  pick(t,v,c){this.apply(t,v,c);Utils.toast('S/N dipilih: '+v,'info');},
  apply(t,v,c){const el=document.getElementById(t);if(el)el.value=v;if(c==='krs'||c==='trm')Forms.checkSerialLive(v,c);else if(c==='track')Tracking.render();else if(c==='hub')QRHub.inspect(v);},
  readDataURL:f=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(new Error('Gagal membaca file'));r.readAsDataURL(f);}),
  loadImg:s=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('Gagal memuat gambar'));i.src=s;}),
  async tryBarcode(img){
    if('BarcodeDetector'in window){try{const d=new BarcodeDetector({formats:['qr_code','code_128','code_39','code_93','ean_13','data_matrix']}),r=await d.detect(img);if(r&&r[0]&&r[0].rawValue)return r[0].rawValue;}catch(e){}}
    try{await this.loadLib('https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js',()=>!!window.ZXing);if(window.ZXing&&window.ZXing.BrowserMultiFormatReader){const r=await new ZXing.BrowserMultiFormatReader().decodeFromImageElement(img);if(r&&r.getText)return r.getText();}}catch(e){}
    return null;
  },
  preprocess(img){
    const sc=img.width>1400?1400/img.width:1,cv=document.createElement('canvas');cv.width=Math.round(img.width*sc);cv.height=Math.round(img.height*sc);
    const ctx=cv.getContext('2d');ctx.drawImage(img,0,0,cv.width,cv.height);
    const id=ctx.getImageData(0,0,cv.width,cv.height),d=id.data,c=1.45,ic=128*(1-c);
    for(let i=0;i<d.length;i+=4){const g=.299*d[i]+.587*d[i+1]+.114*d[i+2],v=Math.max(0,Math.min(255,g*c+ic));d[i]=d[i+1]=d[i+2]=v;}
    ctx.putImageData(id,0,0);return cv.toDataURL('image/png');
  },
  async tryOCR(url){await this.loadLib('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',()=>typeof Tesseract!=='undefined');const r=await Tesseract.recognize(url,'eng',{tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-/:. '});return(r&&r.data&&r.data.text)||'';},
  extractCandidates(txt){
    const up=String(txt||'').toUpperCase(),out=[],re=/(?:S\/N|SN|SERIAL(?:\s*NO\.?)?)[\s:.-]*([A-Z0-9-]{5,24})/g;let m;
    while((m=re.exec(up))!==null){if(m[1])out.push(m[1].replace(/^[-:]+|[-:]+$/g,''));}
    up.split(/[\s,;|]+/).forEach(t=>{const c=t.replace(/[^A-Z0-9-]/g,'');if(c.length>=6&&c.length<=22&&/[A-Z]/.test(c)&&/\d/.test(c))out.push(c);});
    return[...new Set(out)].slice(0,6);
  }
};
const QRHub={
  openScan(autoLive=false){
    Sound.unlock();
    document.getElementById('hub-sn-input').value='';
    document.getElementById('hub-scan-panel').classList.add('hidden');
    document.getElementById('hub-result').innerHTML='<div class="empty-state">Arahkan kamera ke stiker QR / Barcode aset, atau ketik Nomor Seri manual.</div>';
    Modals.open('modal-scan-hub');
    if(autoLive)LiveCam.start('hub-sn-input','hub',false);
  },
  closeScan(){LiveCam.stop();Modals.close('modal-scan-hub');},
  inspect(raw){
    const sn=Utils.normSN(raw),box=document.getElementById('hub-result');
    if(!sn){box.innerHTML='<div class="empty-state">Masukkan atau scan Nomor Seri terlebih dahulu.</div>';return;}
    const sum=Tracking.getSummary(sn);
    if(!sum){
      box.innerHTML=`<div class="hub-card unknown"><div class="hub-status-row"><span class="badge badge-slate">Aset Belum Terdaftar</span><span class="mono-pill">${Utils.esc(sn)}</span></div><p class="hub-desc">Nomor Seri ini belum memiliki riwayat BA Penerimaan maupun BA Kerusakan di database.</p><div class="hub-actions"><button type="button" class="btn btn-primary" onclick="QRHub.goForm('kerusakan','${Utils.esc(sn)}')">Input BA Kerusakan / Servis</button><button type="button" class="btn btn-secondary" onclick="QRHub.goForm('penerimaan','${Utils.esc(sn)}')">Input BA Penerimaan Baru</button><button type="button" class="btn btn-ghost" onclick="QRHub.openLabel('${Utils.esc(sn)}')">Cetak Stiker QR</button></div></div>`;
      return;
    }
    const l=sum.latest,activeKrs=sum.kerusakan.find(k=>k.Status!=='Selesai & Diserahkan'),lastDone=sum.kerusakan.find(k=>k.Status==='Selesai & Diserahkan')||sum.kerusakan[0];
    const lastSvcTxt=lastDone?`${Utils.formatDateID(lastDone.Tanggal_Selesai||lastDone.Tanggal_Rusak)} (${Utils.esc(lastDone.Deskripsi_Kerusakan)})`:'Belum pernah diservis';
    const warnHtml=sum.serviceCount>=3?'<span class="badge badge-rose">Rawan Rusak</span>':'';
    if(activeKrs){
      box.innerHTML=`<div class="hub-card repairing"><div class="hub-status-row"><span class="badge badge-amber">Sedang Dalam Perbaikan</span><span class="mono-pill">${Utils.esc(sn)}</span>${warnHtml}</div><div class="hub-asset-title">${Utils.esc(l.Nama_Barang)} ${Utils.esc(l.Merk)} ${Utils.esc(l.Type)}</div><div class="hub-meta-grid"><div><span>Pemilik / User</span><strong>${Utils.esc(l.User||'-')}</strong></div><div><span>Lokasi / Dept</span><strong>${Utils.esc(l.Lokasi||'-')}</strong></div><div><span>No. BA Aktif</span><strong class="mono-text">${Utils.esc(activeKrs.No_BA)}</strong></div><div><span>Masuk Servis</span><strong>${Utils.formatDateID(activeKrs.Tanggal_Rusak)}</strong></div><div><span>Vendor / Teknisi</span><strong>${Utils.esc(activeKrs.Vendor_Servis||'Internal IT')}</strong></div><div><span>Riwayat Total</span><strong>${sum.serviceCount}x Servis · ${Utils.formatRupiah(sum.totalBiaya)}</strong></div></div><div class="hub-note"><strong>Keluhan aktif:</strong> ${Utils.esc(activeKrs.Deskripsi_Kerusakan)}</div><div class="hub-actions"><button type="button" class="btn btn-emerald" onclick="QRHub.finishService('${Utils.esc(activeKrs.No_BA)}')">Selesaikan Servis & Update Tanggal</button><button type="button" class="btn btn-secondary" onclick="QRHub.closeScan();Printer.open('kerusakan','${Utils.esc(activeKrs.No_BA)}')">Cetak BA Awal</button><button type="button" class="btn btn-ghost" onclick="QRHub.openLabel('${Utils.esc(sn)}')">Cetak Stiker QR</button></div></div>`;
      return;
    }
    box.innerHTML=`<div class="hub-card normal"><div class="hub-status-row"><span class="badge badge-emerald">Status Normal / Aktif</span><span class="mono-pill">${Utils.esc(sn)}</span>${warnHtml}</div><div class="hub-asset-title">${Utils.esc(l.Nama_Barang)} ${Utils.esc(l.Merk)} ${Utils.esc(l.Type)}</div><div class="hub-meta-grid"><div><span>Pemilik / User</span><strong>${Utils.esc(l.User||'-')}</strong></div><div><span>Lokasi / Dept</span><strong>${Utils.esc(l.Lokasi||'-')}</strong></div><div><span>Total Servis</span><strong>${sum.serviceCount}x (${Utils.formatRupiah(sum.totalBiaya)})</strong></div><div><span>Terakhir Servis</span><strong>${lastDone?Utils.formatDateID(lastDone.Tanggal_Selesai||lastDone.Tanggal_Rusak):'Belum pernah'}</strong></div></div><div class="hub-note"><strong>Catatan terakhir:</strong> ${lastSvcTxt}</div><div class="hub-actions"><button type="button" class="btn btn-primary" onclick="QRHub.goForm('kerusakan','${Utils.esc(sn)}')">Lapor Kerusakan / Servis Baru</button><button type="button" class="btn btn-secondary" onclick="QRHub.openLabel('${Utils.esc(sn)}')">Cetak Stiker QR</button><button type="button" class="btn btn-ghost" onclick="QRHub.goTracking('${Utils.esc(sn)}')">Lihat Timeline</button></div></div>`;
  },
  goForm(type,sn){
    this.closeScan();Router.go(type);
    const ctx=type==='penerimaan'?'trm':'krs',el=document.getElementById(`${ctx}-sn`);
    if(el)el.value=sn;Forms.checkSerialLive(sn,ctx);if(Tracking.getSummary(sn))Forms.autoFill(sn,ctx);
  },
  finishService(noBA){this.closeScan();Forms.openUpdate(noBA);},
  goTracking(sn){this.closeScan();Router.go('tracking');document.getElementById('track-search').value=sn;Tracking.render();},
  async openLabel(snRaw){
    const sn=Utils.normSN(snRaw);if(!sn){Utils.toast('Nomor Seri kosong','error');return;}
    const sum=Tracking.getSummary(sn),l=sum?sum.latest:{Nama_Barang:'PERANGKAT IT',Merk:'',Type:'',Lokasi:'-',User:'-'};
    State.activeQR={sn,nama:`${l.Nama_Barang||''} ${l.Merk||''} ${l.Type||''}`.trim()||'PERANGKAT IT',lokasi:l.Lokasi||'-',user:l.User||'-'};
    this.closeScan();Modals.open('modal-qr');await this.renderLabel();
  },
  async renderLabel(){
    if(!State.activeQR)return;
    const stage=document.getElementById('qr-preview-container');
    stage.innerHTML='<div style="padding:20px;font-size:12px;color:var(--text-soft)">Membuat QR vektor...</div>';
    try{
      await Scanner.loadLib('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js',()=>typeof window.qrcode==='function');
      const qr=window.qrcode(0,'M');qr.addData(State.activeQR.sn);qr.make();
      const svgTag=qr.createSvgTag({cellSize:4,margin:1,scalable:true}),size=document.getElementById('qr-size-select').value,copies=Math.max(1,Math.min(12,parseInt(document.getElementById('qr-copies-input').value,10)||1));
      const one=`<div class="qr-sticker size-${size}"><div class="qr-code-box">${svgTag}</div><div class="qr-info"><div class="qr-brand">IT ASSET · SKYBA</div><div class="qr-sn">${Utils.esc(State.activeQR.sn)}</div><div class="qr-name">${Utils.esc(State.activeQR.nama)}</div><div class="qr-loc">${Utils.esc(State.activeQR.lokasi)} · ${Utils.esc(State.activeQR.user)}</div></div></div>`;
      stage.innerHTML=one;
      document.getElementById('print-sheet-root').innerHTML=`<div class="qr-print-grid size-${size}">${Array(copies).fill(one).join('')}</div>`;
    }catch(e){stage.innerHTML=`<div style="color:var(--rose);font-size:12px">Gagal membuat QR: ${Utils.esc(e.message)}</div>`;}
  },
  printLabel(){this.renderLabel().then(()=>setTimeout(()=>window.print(),120));}
};
const Tracking={
  getSummary(snRaw){
    const sn=Utils.normSN(snRaw);if(!sn)return null;
    const krs=State.kerusakan.filter(x=>Utils.normSN(x.No_Seri)===sn),trm=State.penerimaan.filter(x=>Utils.normSN(x.No_Seri)===sn);
    if(!krs.length&&!trm.length)return null;
    const totalBiaya=krs.reduce((s,x)=>s+(parseInt(String(x.Biaya||'0').replace(/[^\d]/g,''),10)||0),0);
    return{sn,serviceCount:krs.length,receiptCount:trm.length,totalBiaya,latest:krs[0]||trm[0],kerusakan:krs,penerimaan:trm};
  },
  render(){
    const q=(document.getElementById('track-search').value||'').trim().toLowerCase(),map=new Map();
    State.penerimaan.forEach(p=>{const sn=Utils.normSN(p.No_Seri);if(!sn)return;if(!map.has(sn))map.set(sn,{sn,krs:[],trm:[],latest:p});map.get(sn).trm.push(p);});
    State.kerusakan.forEach(k=>{const sn=Utils.normSN(k.No_Seri);if(!sn)return;if(!map.has(sn))map.set(sn,{sn,krs:[],trm:[],latest:k});map.get(sn).krs.push(k);map.get(sn).latest=k;});
    let list=Array.from(map.values());
    if(q)list=list.filter(a=>[a.sn,a.latest.Nama_Barang,a.latest.Merk,a.latest.Type,a.latest.Lokasi,a.latest.User].join(' ').toLowerCase().includes(q));
    list.sort((a,b)=>b.krs.length-a.krs.length);
    const box=document.getElementById('tracking-list');
    if(!list.length){box.innerHTML='<div class="card empty-state" style="grid-column:1/-1">Belum ada data perangkat yang cocok.</div>';return;}
    box.innerHTML=list.map(a=>{
      const cnt=a.krs.length,biaya=a.krs.reduce((s,r)=>s+(parseInt(String(r.Biaya||'0').replace(/[^\d]/g,''),10)||0),0);
      const bCls=cnt>=3?'badge-rose':(cnt>0?'badge-amber':'badge-emerald'),bTxt=cnt>=3?`${cnt}x Servis (Rawan Rusak)`:(cnt>0?`${cnt}x Servis`:'Belum Pernah Rusak');
      const evs=[
        ...a.krs.map(k=>({t:'kerusakan',d:k.Tanggal_Rusak||'',no:k.No_BA,title:`${k.Status} — ${k.Deskripsi_Kerusakan}`,sub:`${k.Vendor_Servis||'Internal IT'} · ${Utils.formatRupiah(k.Biaya)}`,done:k.Status==='Selesai & Diserahkan'})),
        ...a.trm.map(p=>({t:'penerimaan',d:p.Tanggal_Terima||'',no:p.No_BA,title:`Penerimaan Barang (${p.Kondisi||'Baik'})`,sub:`User: ${p.User} · Lokasi: ${p.Lokasi}`,done:true}))
      ].sort((x,y)=>String(y.d).localeCompare(String(x.d)));
      const tl=evs.map(e=>`<div class="tl-item ${e.t==='kerusakan'?(e.done?'done':'krs'):''}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><strong>${Utils.formatDateID(e.d)}</strong><button type="button" class="btn btn-ghost btn-sm" style="min-height:24px;padding:0 6px" onclick="Printer.open('${e.t}','${Utils.esc(e.no)}')">${Utils.esc(e.no)}</button></div><div>${Utils.esc(e.title)}</div><div style="color:var(--text-soft)">${Utils.esc(e.sub)}</div></div>`).join('');
      return`<div class="track-card"><div class="track-head"><div><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><span class="mono-pill">${Utils.esc(a.sn)}</span><button type="button" class="btn btn-secondary btn-sm" style="min-height:26px;padding:0 8px;font-size:11px" onclick="QRHub.openLabel('${Utils.esc(a.sn)}')">Stiker QR</button></div><div style="font-weight:700;font-size:15px;margin-top:6px">${Utils.esc(a.latest.Nama_Barang)} ${Utils.esc(a.latest.Merk)} ${Utils.esc(a.latest.Type)}</div><div style="font-size:12px;color:var(--text-muted)">Lokasi: ${Utils.esc(a.latest.Lokasi)} · User: ${Utils.esc(a.latest.User)}</div></div><div style="text-align:right"><span class="badge ${bCls}">${bTxt}</span><div style="font-size:12px;font-weight:700;margin-top:6px">${Utils.formatRupiah(biaya)}</div></div></div><div class="timeline">${tl}</div></div>`;
    }).join('');
  }
};
const Dashboard={
  setFilter(f){State.filter=f;document.querySelectorAll('#dash-filter-tabs .chip-tab').forEach(b=>b.classList.toggle('active',b.dataset.filter===f));this.render();},
  renderKPI(){
    const pr=State.kerusakan.filter(x=>x.Status!=='Selesai & Diserahkan').length,sl=State.kerusakan.filter(x=>x.Status==='Selesai & Diserahkan').length,tr=State.penerimaan.length,by=State.kerusakan.reduce((s,x)=>s+(parseInt(String(x.Biaya||'0').replace(/[^\d]/g,''),10)||0),0);
    document.getElementById('kpi-proses').textContent=pr;document.getElementById('kpi-selesai').textContent=sl;document.getElementById('kpi-terima').textContent=tr;document.getElementById('kpi-biaya').textContent=Utils.formatRupiah(by);
  },
  getRows(){
    return[
      ...State.kerusakan.map(k=>({docType:'kerusakan',noBA:k.No_BA,date:k.Tanggal_Rusak,status:k.Status,barang:`${k.Nama_Barang} ${k.Merk} ${k.Type}`,sn:k.No_Seri,user:k.User,lokasi:k.Lokasi,info:k.Deskripsi_Kerusakan,biaya:k.Biaya})),
      ...State.penerimaan.map(p=>({docType:'penerimaan',noBA:p.No_BA,date:p.Tanggal_Terima,status:'Diterima',barang:`${p.Nama_Barang} ${p.Merk} ${p.Type}`,sn:p.No_Seri,user:p.User,lokasi:p.Lokasi,info:p.Spesifikasi?p.Spesifikasi.replace(/\n/g,', '):(p.Kondisi||'Kondisi baik'),biaya:''}))
    ].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  },
  render(){
    this.renderKPI();
    const q=(document.getElementById('dash-search').value||'').trim().toLowerCase();
    let rows=this.getRows();
    if(State.filter==='proses')rows=rows.filter(r=>r.docType==='kerusakan'&&r.status!=='Selesai & Diserahkan');
    else if(State.filter==='selesai')rows=rows.filter(r=>r.docType==='kerusakan'&&r.status==='Selesai & Diserahkan');
    else if(State.filter==='penerimaan')rows=rows.filter(r=>r.docType==='penerimaan');
    if(q)rows=rows.filter(r=>[r.noBA,r.barang,r.sn,r.user,r.lokasi,r.info].join(' ').toLowerCase().includes(q));
    const tb=document.getElementById('dash-table-body'),ml=document.getElementById('dash-mobile-list');
    if(!rows.length){const emp='<div class="empty-state">Belum ada berita acara yang sesuai filter.</div>';tb.innerHTML=`<tr><td colspan="6">${emp}</td></tr>`;ml.innerHTML=emp;return;}
    tb.innerHTML=rows.map(r=>{
      const b=r.docType==='penerimaan'?'<span class="badge badge-cobalt">Penerimaan</span>':(r.status==='Selesai & Diserahkan'?'<span class="badge badge-emerald">Selesai</span>':'<span class="badge badge-amber">Dalam Perbaikan</span>');
      const sum=Tracking.getSummary(r.sn),cnt=(sum&&sum.serviceCount>1)?`<span class="badge ${sum.serviceCount>=3?'badge-rose':'badge-slate'}" style="margin-left:4px">${sum.serviceCount}x servis</span>`:'';
      const upd=r.docType==='kerusakan'?`<button class="btn btn-sm ${r.status==='Selesai & Diserahkan'?'btn-secondary':'btn-emerald'}" onclick="Forms.openUpdate('${Utils.esc(r.noBA)}')">${r.status==='Selesai & Diserahkan'?'Edit':'Selesaikan'}</button>`:'';
      return`<tr><td><div class="mono-text" style="font-weight:600">${Utils.esc(r.noBA)}</div><div style="font-size:12px;color:var(--text-soft)">${Utils.formatDateID(r.date)}</div></td><td>${b}</td><td><div style="font-weight:600">${Utils.esc(r.barang)}</div><div style="margin-top:3px"><span class="mono-pill">${Utils.esc(r.sn)}</span>${cnt}</div></td><td><div style="font-weight:600">${Utils.esc(r.user)}</div><div style="font-size:12px;color:var(--text-soft)">${Utils.esc(r.lokasi)}</div></td><td style="max-width:250px"><div style="font-size:12px;color:var(--text-muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${Utils.esc(r.info)}</div>${r.docType==='kerusakan'?`<div style="font-weight:700;font-size:12px;margin-top:3px">${Utils.formatRupiah(r.biaya)}</div>`:''}</td><td class="text-right"><div style="display:inline-flex;gap:5px;justify-content:flex-end;flex-wrap:wrap">${upd}<button class="btn btn-secondary btn-sm" onclick="QRHub.openLabel('${Utils.esc(r.sn)}')">QR</button><button class="btn btn-secondary btn-sm" onclick="Printer.open('${r.docType}','${Utils.esc(r.noBA)}')">Cetak</button><button class="btn btn-danger-ghost btn-sm" onclick="Forms.remove('${r.docType}','${Utils.esc(r.noBA)}')">Hapus</button></div></td></tr>`;
    }).join('');
    ml.innerHTML=rows.map(r=>{
      const b=r.docType==='penerimaan'?'<span class="badge badge-cobalt">Penerimaan</span>':(r.status==='Selesai & Diserahkan'?'<span class="badge badge-emerald">Selesai</span>':'<span class="badge badge-amber">Dalam Perbaikan</span>');
      const sum=Tracking.getSummary(r.sn),cnt=(sum&&sum.serviceCount>1)?`<span class="badge ${sum.serviceCount>=3?'badge-rose':'badge-slate'}">${sum.serviceCount}x servis</span>`:'';
      const upd=r.docType==='kerusakan'?`<button class="btn btn-sm ${r.status==='Selesai & Diserahkan'?'btn-secondary':'btn-emerald'}" onclick="Forms.openUpdate('${Utils.esc(r.noBA)}')">${r.status==='Selesai & Diserahkan'?'Edit':'Selesaikan'}</button>`:'';
      return`<div class="m-item"><div class="m-item-top"><div><div class="mono-text" style="font-weight:600">${Utils.esc(r.noBA)}</div><div class="m-item-title">${Utils.esc(r.barang)}</div></div>${b}</div><div class="m-item-meta"><span class="mono-pill">${Utils.esc(r.sn)}</span>${cnt}<span>${Utils.formatDateID(r.date)}</span><span>${Utils.esc(r.user)} (${Utils.esc(r.lokasi)})</span>${r.docType==='kerusakan'?`<strong>${Utils.formatRupiah(r.biaya)}</strong>`:''}</div><div style="font-size:12px;color:var(--text-muted)">${Utils.esc(r.info)}</div><div class="m-item-actions">${upd}<button class="btn btn-secondary btn-sm" onclick="QRHub.openLabel('${Utils.esc(r.sn)}')">Stiker QR</button><button class="btn btn-secondary btn-sm" onclick="Printer.open('${r.docType}','${Utils.esc(r.noBA)}')">Cetak BA</button><button class="btn btn-danger-ghost btn-sm" onclick="Forms.remove('${r.docType}','${Utils.esc(r.noBA)}')">Hapus</button></div></div>`;
    }).join('');
  }
};
const Forms={
  applyDefaults(){
    const c=State.config||{},tk=c.ttdKerusakan||[],tt=c.ttdPenerimaan||[],today=Utils.todayISO();
    const set=(id,v)=>{const e=document.getElementById(id);if(e)e.value=v||'';};
    set('krs-tgl',today);set('trm-tgl',today);
    set('krs-pembuat-nama',c.pembuatNama);set('krs-pembuat-id',c.pembuatId);set('krs-pembuat-bagian',c.pembuatBagian);set('krs-kota',c.kota||'Bantul');
    set('krs-ttd-1',tk[0]?.nama);set('krs-ttd-2',tk[1]?.nama);set('krs-ttd-3',tk[2]?.nama);set('krs-ttd-4',tk[3]?.nama);
    set('trm-pembuat-nama',c.pembuatNama);set('trm-pembuat-id',c.pembuatId);set('trm-pembuat-bagian',c.pembuatBagian);set('trm-kota',c.kotaPenerimaan||'Yogyakarta');
    set('trm-ttd-1',tt[0]?.nama);set('trm-ttd-2',tt[1]?.nama);set('trm-ttd-3',tt[2]?.nama);set('trm-ttd-4',tt[3]?.nama);
    const dl=document.getElementById('dept-datalist');
    dl.innerHTML=String(c.departemen||'').split(',').map(x=>x.trim()).filter(Boolean).map(d=>`<option value="${Utils.esc(d)}">`).join('');
    this.toggleKrsSelesaiFields();
  },
  toggleKrsSelesaiFields(){
    const done=document.getElementById('krs-status').value==='Selesai & Diserahkan';
    document.getElementById('krs-tgl-selesai-wrap').classList.toggle('hidden',!done);
    if(done&&!document.getElementById('krs-tgl-selesai').value)document.getElementById('krs-tgl-selesai').value=Utils.todayISO();
  },
  checkSerialLive(val,ctx){
    const box=document.getElementById(`${ctx}-sn-history`),sum=Tracking.getSummary(val);
    if(!sum){box.classList.add('hidden');box.innerHTML='';return;}
    box.classList.remove('hidden');box.classList.toggle('warn',sum.serviceCount>=3);
    const l=sum.latest,activeKrs=sum.kerusakan.find(k=>k.Status!=='Selesai & Diserahkan'),lastSvc=sum.kerusakan[0];
    const extraBtn=activeKrs?`<button type="button" class="btn btn-emerald btn-sm" onclick="Forms.openUpdate('${Utils.esc(activeKrs.No_BA)}')">Selesaikan BA Aktif</button>`:`<button type="button" class="btn btn-primary btn-sm" onclick="Forms.autoFill('${Utils.esc(sum.sn)}','${ctx}')">Auto-Fill Detail Aset</button>`;
    box.innerHTML=`<div class="sn-history-head"><div><strong>Riwayat S/N: ${sum.serviceCount}x Servis</strong> · Total ${Utils.formatRupiah(sum.totalBiaya)} · Terakhir: ${lastSvc?Utils.formatDateID(lastSvc.Tanggal_Selesai||lastSvc.Tanggal_Rusak):'Belum pernah'} ${sum.serviceCount>=3?'<span class="badge badge-rose">Unit Rawan Rusak</span>':''}</div>${extraBtn}</div><div style="color:var(--text-muted)">Pemilik: <strong>${Utils.esc(l.User)}</strong> · Lokasi: <strong>${Utils.esc(l.Lokasi)}</strong> · Unit: ${Utils.esc(l.Nama_Barang)} ${Utils.esc(l.Merk)} ${Utils.esc(l.Type)}</div>`;
  },
  autoFill(sn,ctx){
    const sum=Tracking.getSummary(sn);if(!sum)return;const l=sum.latest;
    const set=(id,v)=>{const e=document.getElementById(id);if(e&&v)e.value=v;};
    set(`${ctx}-barang`,l.Nama_Barang);set(`${ctx}-merk`,l.Merk);set(`${ctx}-type`,l.Type);set(`${ctx}-lokasi`,l.Lokasi);set(`${ctx}-user`,l.User);
    if(ctx==='trm'&&l.Spesifikasi)set('trm-spek',l.Spesifikasi);
    Utils.toast('Detail aset otomatis terisi dari riwayat S/N','success');
  },
  async submitKerusakan(e){
    e.preventDefault();if(!State.configured){Utils.toast('Hubungkan Spreadsheet terlebih dahulu di Konfigurasi','error');Router.go('settings');return;}
    const payload=Object.fromEntries(new FormData(e.target).entries());
    Utils.loading(true,'Menyimpan BA Kerusakan...');
    try{
      const res=await Api.run('createKerusakan',payload);
      State.kerusakan.unshift(res.record);Dashboard.render();this.resetKerusakan();
      Utils.toast(`Berhasil disimpan: ${res.record.No_BA}`,'success');
      Router.go('dashboard');Printer.open('kerusakan',res.record.No_BA);
    }catch(err){Utils.toast(err.message,'error');}finally{Utils.loading(false);}
  },
  async submitPenerimaan(e){
    e.preventDefault();if(!State.configured){Utils.toast('Hubungkan Spreadsheet terlebih dahulu di Konfigurasi','error');Router.go('settings');return;}
    const payload=Object.fromEntries(new FormData(e.target).entries());
    Utils.loading(true,'Menyimpan BA Penerimaan...');
    try{
      const res=await Api.run('createPenerimaan',payload);
      State.penerimaan.unshift(res.record);Dashboard.render();this.resetPenerimaan();
      Utils.toast(`Berhasil disimpan: ${res.record.No_BA}`,'success');
      Router.go('dashboard');Printer.open('penerimaan',res.record.No_BA);
    }catch(err){Utils.toast(err.message,'error');}finally{Utils.loading(false);}
  },
  openUpdate(noBA){
    const rec=State.kerusakan.find(x=>x.No_BA===noBA);if(!rec)return;
    document.getElementById('upd-noba').value=rec.No_BA;
    document.getElementById('upd-noba-label').textContent=`${rec.No_BA} · ${rec.Nama_Barang} ${rec.Merk} (${rec.No_Seri})`;
    document.getElementById('upd-status').value='Selesai & Diserahkan';
    document.getElementById('upd-tgl-selesai').value=Utils.todayISO();
    document.getElementById('upd-vendor').value=rec.Vendor_Servis||'';
    document.getElementById('upd-biaya').value=rec.Biaya||'0';
    document.getElementById('upd-tindakan').value=rec.Tindakan_Perbaikan||'';
    document.getElementById('upd-deskripsi').value=rec.Deskripsi_Kerusakan||'';
    Modals.open('modal-update');
  },
  async submitUpdateKerusakan(e){
    e.preventDefault();const payload=Object.fromEntries(new FormData(e.target).entries());
    Utils.loading(true,'Memperbarui status BA...');
    try{
      const res=await Api.run('updateKerusakan',payload);
      const idx=State.kerusakan.findIndex(x=>x.No_BA===payload.No_BA);
      if(idx!==-1)State.kerusakan[idx]=res.record;
      Dashboard.render();Modals.close('modal-update');
      Utils.toast('Status BA diperbarui & tanggal selesai tersimpan!','success');
      Printer.open('kerusakan',res.record.No_BA);
    }catch(err){Utils.toast(err.message,'error');}finally{Utils.loading(false);}
  },
  async remove(type,noBA){
    if(!confirm(`Hapus permanen dokumen ${noBA} dari Spreadsheet?`))return;
    Utils.loading(true,'Menghapus dokumen...');
    try{
      await Api.run('deleteRecord',type,noBA);
      if(type==='penerimaan')State.penerimaan=State.penerimaan.filter(x=>x.No_BA!==noBA);
      else State.kerusakan=State.kerusakan.filter(x=>x.No_BA!==noBA);
      Dashboard.render();Utils.toast('Dokumen berhasil dihapus','success');
    }catch(err){Utils.toast(err.message,'error');}finally{Utils.loading(false);}
  },
  resetKerusakan(){setTimeout(()=>{document.getElementById('krs-scan-panel').classList.add('hidden');document.getElementById('krs-sn-history').classList.add('hidden');this.applyDefaults();},10);},
  resetPenerimaan(){setTimeout(()=>{document.getElementById('trm-scan-panel').classList.add('hidden');document.getElementById('trm-sn-history').classList.add('hidden');this.applyDefaults();},10);}
};
const Printer={
  open(type,noBA){
    const rec=(type==='penerimaan'?State.penerimaan:State.kerusakan).find(x=>x.No_BA===noBA);if(!rec)return;
    State.activePrint={type,rec};
    const sel=document.getElementById('print-mode-select');
    if(type==='kerusakan'){sel.classList.remove('hidden');sel.value=rec.Status==='Selesai & Diserahkan'?'gabungan':'awal';}
    else sel.classList.add('hidden');
    this.refreshMode();Modals.open('modal-print');
  },
  refreshMode(){
    if(!State.activePrint)return;
    const{type,rec}=State.activePrint,mode=document.getElementById('print-mode-select').value;
    const html=type==='penerimaan'?this.buildPenerimaan(rec):this.buildKerusakan(rec,mode);
    document.getElementById('print-preview-container').innerHTML=html;
    document.getElementById('print-sheet-root').innerHTML=`<div class="a4-paper">${html}</div>`;
  },
  buildKerusakan(r,mode){
    const biayaNum=parseInt(String(r.Biaya||'0').replace(/[^\d]/g,''),10)||0;
    const vendorTxt=r.Vendor_Servis?` Unit tersebut telah dikirim ke <strong>${Utils.esc(r.Vendor_Servis)}</strong>${r.Tindakan_Perbaikan?` untuk dilakukan ${Utils.esc(r.Tindakan_Perbaikan)}`:''}${biayaNum>0?` dengan biaya sebesar <strong>${Utils.formatRupiah(biayaNum)}</strong>`:''}.`:(r.Tindakan_Perbaikan?` Telah dilakukan tindakan berupa ${Utils.esc(r.Tindakan_Perbaikan)}${biayaNum>0?` dengan biaya sebesar <strong>${Utils.formatRupiah(biayaNum)}</strong>`:''}.`:'');
    const p2=mode==='gabungan'
      ?`Saat ini perangkat telah selesai diperbaiki dan telah dipasang kembali di lokasi <strong>${Utils.esc(r.Lokasi)}</strong>${r.Tanggal_Selesai?` pada tanggal ${Utils.formatDateID(r.Tanggal_Selesai)}`:''}. Berdasarkan hasil pengujian bersama user (${Utils.esc(r.User)}), unit telah dapat digunakan kembali dengan normal. Adapun detail barang adalah sebagai berikut:`
      :`Saat ini perangkat masih dalam proses penanganan dan perbaikan${r.Vendor_Servis?` di ${Utils.esc(r.Vendor_Servis)}`:' oleh tim IT'}. Adapun detail barang yang mengalami kerusakan adalah sebagai berikut:`;
    const tglDoc=mode==='gabungan'&&r.Tanggal_Selesai?r.Tanggal_Selesai:r.Tanggal_Rusak;
    const ttds=[[r.TTD_1_Label||'Dibuat,',r.TTD_1_Nama],[r.TTD_2_Label||'Mengetahui,',r.TTD_2_Nama],[r.TTD_3_Label||'Mengetahui,',r.TTD_3_Nama],[r.TTD_4_Label||'Mengetahui,',r.TTD_4_Nama]];
    return`<div class="ba-header"><h2 class="ba-title">BERITA ACARA KERUSAKAN</h2><div class="ba-number">Nomor: ${Utils.esc(r.No_BA)}</div></div><p class="ba-p">Saya yang bertanda tangan di bawah ini:</p><table class="ba-identity"><tr><td style="width:90px">Nama</td><td>:</td><td><strong>${Utils.esc(r.Pembuat_Nama)}</strong></td></tr><tr><td>No. ID</td><td>:</td><td>${Utils.esc(r.Pembuat_ID)}</td></tr><tr><td>Bagian</td><td>:</td><td>${Utils.esc(r.Pembuat_Bagian)}</td></tr></table><p class="ba-p">Dengan ini memberitahukan bahwa pada tanggal <strong>${Utils.formatDateID(r.Tanggal_Rusak)}</strong>, perangkat <strong>${Utils.esc(r.Nama_Barang)} ${Utils.esc(r.Merk)} ${Utils.esc(r.Type)}</strong> milik departemen <strong>${Utils.esc(r.Lokasi)}</strong> mengalami kerusakan yaitu ${Utils.esc(r.Deskripsi_Kerusakan)}.${vendorTxt}</p><p class="ba-p">${p2}</p><table class="ba-table"><thead><tr><th>No</th><th>Nama Barang</th><th>Merk</th><th>Type</th><th>No. Seri</th><th>Qty</th><th>User</th><th>Lokasi</th></tr></thead><tbody><tr><td class="center">1</td><td>${Utils.esc(r.Nama_Barang)}</td><td>${Utils.esc(r.Merk)}</td><td>${Utils.esc(r.Type)}</td><td style="font-family:monospace;font-weight:700">${Utils.esc(r.No_Seri)}</td><td class="center">${Utils.esc(r.Qty||'1')}</td><td>${Utils.esc(r.User)}</td><td>${Utils.esc(r.Lokasi)}</td></tr></tbody></table><p class="ba-p">Demikian berita acara ini dibuat dengan sebenar-benarnya agar dapat dipergunakan sebagaimana mestinya.</p><div class="ba-date-loc">${Utils.esc(r.Kota||'Bantul')}, ${Utils.formatDateID(tglDoc)}</div><div class="ba-sign-grid">${ttds.map(t=>`<div><div>${Utils.esc(t[0])}</div><div class="ba-sign-space"></div><div class="ba-sign-name">${t[1]?`( ${Utils.esc(t[1])} )`:'( \u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0 )'}</div></div>`).join('')}</div><div class="ba-footer-note"><span>SkyBA · skyyproject.my.id</span><span>Status: ${Utils.esc(r.Status)}</span></div>`;
  },
  buildPenerimaan(r){
    const spekHtml=Utils.esc(r.Spesifikasi||'-').replace(/\n/g,'<br>');
    const ttds=[[r.TTD_1_Label||'Dibuat,',r.TTD_1_Nama],[r.TTD_2_Label||'Diperiksa,',r.TTD_2_Nama],[r.TTD_3_Label||'Mengetahui,',r.TTD_3_Nama||r.User],[r.TTD_4_Label||'Mengetahui,',r.TTD_4_Nama]];
    return`<div class="ba-header"><h2 class="ba-title">BERITA ACARA PENERIMAAN BARANG</h2><div class="ba-number">Nomor: ${Utils.esc(r.No_BA)}</div></div><p class="ba-p">Saya yang bertanda tangan di bawah ini:</p><table class="ba-identity"><tr><td style="width:90px">Nama</td><td>:</td><td><strong>${Utils.esc(r.Pembuat_Nama)}</strong></td></tr><tr><td>No. ID</td><td>:</td><td>${Utils.esc(r.Pembuat_ID)}</td></tr><tr><td>Bagian</td><td>:</td><td>${Utils.esc(r.Pembuat_Bagian)}</td></tr></table><p class="ba-p">Dengan ini menerangkan bahwa pada tanggal <strong>${Utils.formatDateID(r.Tanggal_Terima)}</strong> telah diterima sebanyak <strong>${Utils.esc(r.Qty||'1')} unit ${Utils.esc(r.Nama_Barang)} ${Utils.esc(r.Merk)} ${Utils.esc(r.Type)}</strong>, dengan detail barang sebagai berikut:</p><table class="ba-table"><thead><tr><th>No</th><th>Nama Barang</th><th>Merk</th><th>Type</th><th>No. Seri</th><th>Spesifikasi Barang</th><th>Qty</th><th>User</th><th>Lokasi</th><th>Suplier</th></tr></thead><tbody><tr><td class="center">1</td><td>${Utils.esc(r.Nama_Barang)}</td><td>${Utils.esc(r.Merk)}</td><td>${Utils.esc(r.Type)}</td><td style="font-family:monospace;font-weight:700">${Utils.esc(r.No_Seri)}</td><td>${spekHtml}</td><td class="center">${Utils.esc(r.Qty||'1')}</td><td>${Utils.esc(r.User)}</td><td>${Utils.esc(r.Lokasi)}</td><td>${Utils.esc(r.Suplier||'-')}</td></tr></tbody></table><p class="ba-p">Perangkat <strong>${Utils.esc(r.Qty||'1')} unit ${Utils.esc(r.Nama_Barang)}</strong> tersebut telah diperiksa dan diterima dalam kondisi ${Utils.esc(r.Kondisi||'baik, lengkap, dan berfungsi normal')}. Demikian berita acara ini kami buat dengan sebenar-benarnya agar dapat dipergunakan sebagaimana mestinya.</p><div class="ba-date-loc">${Utils.esc(r.Kota||'Yogyakarta')}, ${Utils.formatDateID(r.Tanggal_Terima)}</div><div class="ba-sign-grid">${ttds.map(t=>`<div><div>${Utils.esc(t[0])}</div><div class="ba-sign-space"></div><div class="ba-sign-name">${t[1]?`( ${Utils.esc(t[1])} )`:'( \u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0 )'}</div></div>`).join('')}</div><div class="ba-footer-note"><span>SkyBA · skyyproject.my.id</span><span>S/N: ${Utils.esc(r.No_Seri)}</span></div>`;
  }
};
const Settings={
  fillUI(){
    const c=State.config||{},tk=c.ttdKerusakan||[],tt=c.ttdPenerimaan||[],set=(id,v)=>{const e=document.getElementById(id);if(e)e.value=v||'';};
    set('cfg-sheet-url',State.spreadsheetUrl);
    const link=document.getElementById('cfg-open-sheet');link.href=State.spreadsheetUrl||'#';link.classList.toggle('hidden',!State.spreadsheetUrl);
    set('cfg-pembuat-nama',c.pembuatNama);set('cfg-pembuat-id',c.pembuatId);set('cfg-pembuat-bagian',c.pembuatBagian);
    set('cfg-kota',c.kota);set('cfg-kota-trm',c.kotaPenerimaan);set('cfg-dept',c.departemen);
    set('cfg-krs-t1',tk[0]?.nama);set('cfg-krs-t2',tk[1]?.nama);set('cfg-krs-t3',tk[2]?.nama);set('cfg-krs-t4',tk[3]?.nama);
    set('cfg-trm-t1',tt[0]?.nama);set('cfg-trm-t2',tt[1]?.nama);set('cfg-trm-t3',tt[2]?.nama);set('cfg-trm-t4',tt[3]?.nama);
  },
  async saveSpreadsheet(){
    const url=document.getElementById('cfg-sheet-url').value.trim();if(!url){Utils.toast('Masukkan link Google Spreadsheet terlebih dahulu','error');return;}
    Utils.loading(true,'Menghubungkan Spreadsheet...');
    try{const res=await Api.run('saveSpreadsheetConfig',url);Utils.toast(`Terhubung ke: ${res.spreadsheetName}`,'success');await App.loadData(false);}
    catch(err){Utils.toast(err.message,'error');}finally{Utils.loading(false);}
  },
  async saveConfig(e){
    e.preventDefault();const get=id=>document.getElementById(id).value.trim();
    const cfg={pembuatNama:get('cfg-pembuat-nama'),pembuatId:get('cfg-pembuat-id'),pembuatBagian:get('cfg-pembuat-bagian'),kota:get('cfg-kota'),kotaPenerimaan:get('cfg-kota-trm'),departemen:get('cfg-dept'),ttdKerusakan:[{label:'Dibuat,',nama:get('cfg-krs-t1')},{label:'Mengetahui,',nama:get('cfg-krs-t2')},{label:'Mengetahui,',nama:get('cfg-krs-t3')},{label:'Mengetahui,',nama:get('cfg-krs-t4')}],ttdPenerimaan:[{label:'Dibuat,',nama:get('cfg-trm-t1')},{label:'Diperiksa,',nama:get('cfg-trm-t2')},{label:'Mengetahui,',nama:get('cfg-trm-t3')},{label:'Mengetahui,',nama:get('cfg-trm-t4')}]};
    Utils.loading(true,'Menyimpan konfigurasi...');
    try{const res=await Api.run('saveAppConfig',cfg);State.config=res.config;Forms.applyDefaults();Utils.toast('Konfigurasi default tersimpan','success');}
    catch(err){Utils.toast(err.message,'error');}finally{Utils.loading(false);}
  }
};
const App={
  async loadData(showToast=false){
    Sound.renderBtn();Utils.loading(true,'Menyinkronkan database...');
    try{
      const d=await Api.run('getInitialData');
      State.configured=d.configured;State.spreadsheetUrl=d.spreadsheetUrl;State.spreadsheetName=d.spreadsheetName;
      State.config=d.config||{};State.kerusakan=d.kerusakan||[];State.penerimaan=d.penerimaan||[];
      this.updateDbStatus();Forms.applyDefaults();Settings.fillUI();Dashboard.render();
      if(showToast)Utils.toast('Data berhasil disinkronkan','success');
    }catch(err){
      document.querySelector('#sidebar-db-status .db-pill-text').textContent='Gagal Muat DB';
      Utils.toast(err.message,'error');
    }finally{Utils.loading(false);}
  },
  updateDbStatus(){
    const pill=document.getElementById('sidebar-db-status'),ban=document.getElementById('setup-banner');
    pill.classList.toggle('ok',State.configured);
    pill.querySelector('.db-pill-text').textContent=State.configured?(State.spreadsheetName||'Spreadsheet Aktif'):'DB Belum Diatur';
    ban.classList.toggle('hidden',State.configured);
  }
};
PWA.init();
document.addEventListener('DOMContentLoaded',()=>App.loadData(false));
