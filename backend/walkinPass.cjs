const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");
const fs = require("node:fs");
const path = require("node:path");

const TRACKING_URL = "https://kothari-careers.web.app/status";

async function createPass(candidate) {
  if (!candidate.token || !candidate.accessCode) {
    throw new Error("Missing pass credentials");
  }

  const qr = await QRCode.toBuffer(TRACKING_URL,{
    width:300,
    margin:2,
    errorCorrectionLevel:"M"
  });

  return new Promise((resolve,reject)=>{
    const doc = new PDFDocument({
      size:"A4",
      margin:40
    });

    const chunks=[];
    doc.on("data",chunk=>chunks.push(chunk));
    doc.on("end",()=>resolve(Buffer.concat(chunks)));
    doc.on("error",reject);

    const navy="#102B46";
    const gold="#C5A365";

    const onsite=candidate.registrationType==="walkin";

    function center(text,y,size=12,color=navy,bold=false){
      doc.fillColor(color)
        .font(bold?"Helvetica-Bold":"Helvetica")
        .fontSize(size)
        .text(String(text),45,y,{
          width:505,
          align:"center",
          lineBreak:false
        });
    }

    doc.roundedRect(24,24,547,794,12)
      .lineWidth(2)
      .strokeColor(gold)
      .stroke();

    const logo=path.join(
      __dirname,"assets","kothari-logo.png"
    );

    if(fs.existsSync(logo)){
      doc.image(logo,252,42,{fit:[90,90]});
    }

    center("KOTHARI INTERNATIONAL SCHOOL",145,20,navy,true);
    center("NOIDA | RECRUITMENT DEPARTMENT",175,10);

    doc.moveTo(65,198)
      .lineTo(530,198)
      .strokeColor(gold)
      .stroke();

    center("WALK-IN INTERVIEW ENTRY PASS",215,20,navy,true);

    center(
      onsite?"ON-SPOT WALK-IN REGISTRATION":"ONLINE REGISTRATION",
      251,12,onsite?"#92400E":"#166534",true
    );

    doc.roundedRect(65,280,465,100,10).fill(navy);

    center("CANDIDATE TOKEN NUMBER",295,11,gold,true);
    center(candidate.token,319,40,"#FFFFFF",true);

    center("CONFIRMED ENTRY PASS",395,13,"#15803D",true);

    function field(label,value,y){
      doc.font("Helvetica")
        .fontSize(10)
        .fillColor("#64748B")
        .text(label,65,y,{width:465});

      doc.font("Helvetica-Bold")
        .fontSize(15)
        .fillColor(navy)
        .text(String(value||"-"),65,y+15,{
          width:465,
          height:38,
          ellipsis:true
        });
    }

    field("CANDIDATE NAME",
      candidate.fullName||candidate.name,425);

    field("POSITION / SUBJECT",
      [candidate.position,candidate.subject]
        .filter(Boolean).join(" - "),485);

    field("INTERVIEW DATE & TIME",
      "6 January 2027 | 10:00 AM - 2:00 PM",545);

    doc.roundedRect(65,600,465,130,8)
      .fill("#F1F5F9");

    doc.image(qr,78,610,{fit:[108,108]});

    doc.fillColor(navy)
      .font("Helvetica-Bold")
      .fontSize(11)
      .text("TRACK YOUR INTERVIEW",205,613);

    doc.fontSize(10)
      .fillColor("#64748B")
      .text("Private Access Code",205,636);

    doc.font("Helvetica-Bold")
      .fontSize(17)
      .fillColor(navy)
      .text(candidate.accessCode,205,653);

    doc.fontSize(11)
      .fillColor("#214D78")
      .text("Click here to track your status",205,688,{
        link:TRACKING_URL,
        underline:true
      });

    center("Present this pass at the main gate and report to reception.",750,10);
    center("Keep your private access code confidential.",768,9);
    center("Powered by Build With Vistar",793,9,gold);

    doc.end();
  });
}

module.exports={createPass};
