(function () {
  "use strict";
  const form=document.getElementById("wsc-contact-form");
  const fields=document.getElementById("contact-fields");
  const status=document.getElementById("contact-status");
  const button=document.getElementById("contact-submit");
  if(!form || !fields || !status || !button) return;
  const endpoint=window.WSC_FORM_ENDPOINT;
  if(endpoint!=="https://saika.rss7.net/contact-api/index.php") return;
  const show=(message,ready)=>{status.textContent=message;status.classList.toggle("ready",ready);};
  let ready=false, busy=false, openedAt=Date.now();
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(!ready||busy||!form.reportValidity())return;
    const data=Object.fromEntries(new FormData(form));
    if(data._gotcha||Date.now()-openedAt<3000){show("入力内容を確認して、数秒後にもう一度送信してください。",false);return;}
    busy=true;button.disabled=true;
    show("送信中です…",false);
    try{
      const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(15000)});
      if(response.status===429){show("送信回数の上限です。時間をおいて再度お試しください。",false);return;}
      if(response.status===422){show("入力内容を確認してください。",false);return;}
      if(!response.ok)throw Error("send");
      const result=await response.json();
      if(result.ok!==true)throw Error("send");
      form.reset();openedAt=Date.now();show("送信しました。担当者からの返信をお待ちください。",true);
    }catch(e){show("送信完了を確認できませんでした。重複送信にご注意のうえ、時間をおいて再度お試しください。",false);}
    finally{busy=false;button.disabled=false;}
  });
  fetch(endpoint,{method:"GET",credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(10000)})
    .then(async r=>{if(!r.ok)throw Error("not ready");return r.json();})
    .then(result=>{if(result.ready!==true)return;ready=true;fields.disabled=false;show("お問い合わせを受け付けています。必要事項を入力して送信してください。",true);})
    .catch(()=>{show("現在、フォームの受付を停止しています。時間をおいてお試しください。",false);});
})();
