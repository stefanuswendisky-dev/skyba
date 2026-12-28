const FALLBACK_GAS_URL='https://script.googleusercontent.com/macros/echo?user_content_key=AYwcFurPSmwGwjKtLe9HZ2XaPvcV13EfNbsoVSX2i7BEEywKEZxPbYg6OhPf6WRYzr9loi5zjs81K4hc-gkxhrdK1ucIDtB03uU0Xth-5LGPUegHJubjnHaLnyitjchYZwJdHojIcX18JlSfF5etlGEay2h2B6iPmSd-BGTeJkcZkGzpyc1NGAU1kDWXUIgJCFk79rY2zXUhtNvM2IDQutjSkxi_DanMHQs22v3gOBsPQCF26zm-wv2k19OFuTM7LVVwpRQBoAsDZDixY4elGff1HAnn7FujFg&lib=M_Nga8r2uo6dtpi1pfR_tPOXi5dybRMVt';
module.exports=async(req,res)=>{
  const target=process.env.GAS_API_URL||FALLBACK_GAS_URL;
  if(!target||target.includes('GANTI_ID_DEPLOY_KAMU'))return res.status(500).json({ok:false,error:'GAS_API_URL belum diisi di Vercel Environment Variables atau api/gas.js'});
  if(req.method==='OPTIONS')return res.status(200).end();
  try{
    const opt={method:req.method==='POST'?'POST':'GET',redirect:'follow'};
    if(req.method==='POST'){
      opt.headers={'Content-Type':'text/plain;charset=utf-8'};
      opt.body=typeof req.body==='string'?req.body:JSON.stringify(req.body||{});
    }
    const r=await fetch(target,opt);
    const txt=await r.text();
    let data;
    try{data=JSON.parse(txt);}catch(e){
      return res.status(502).json({ok:false,error:'Respon GAS bukan JSON (HTTP '+r.status+'). Pastikan Code.gs sudah Deploy New Version dengan akses Anyone.'});
    }
    return res.status(200).json(data);
  }catch(err){
    return res.status(500).json({ok:false,error:'Proxy gagal menghubungi GAS: '+(err.message||String(err))});
  }
};
