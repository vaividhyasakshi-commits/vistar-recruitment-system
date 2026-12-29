const PDFDocument = require("pdfkit");
const fs = require("node:fs");
const path = require("node:path");

function createPass(candidate) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 45
    });

    const chunks = [];
    doc.on("data", chunk => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const navy = "#102B46";
    const gold = "#C5A365";

    doc.lineWidth(2)
       .strokeColor(gold)
       .roundedRect(25, 25, 545, 790, 12)
       .stroke();

    const logo = path.join(__dirname,"assets","kothari-logo.png");

    if (fs.existsSync(logo)) {
      doc.image(logo, 257, 55, {fit:[80,80]});
    }

    doc.fillColor(navy)
       .font("Helvetica-Bold")
       .fontSize(19)
       .text("KOTHARI INTERNATIONAL SCHOOL",45,155,{
         width:505,align:"center"
       });

    doc.font("Helvetica")
       .fontSize(12)
       .text("NOIDA",45,184,{width:505,align:"center"});

    doc.font("Helvetica-Bold")
       .fontSize(19)
       .text("WALK-IN INTERVIEW PASS",45,225,{
         width:505,align:"center"
       });

    doc.roundedRect(65,270,465,105,10).fill(navy);

    doc.fillColor(gold)
       .fontSize(11)
       .text("CANDIDATE TOKEN NUMBER",65,285,{
         width:465,align:"center"
       });

    doc.fillColor("#FFFFFF")
       .fontSize(39)
       .text(candidate.token,65,310,{
         width:465,align:"center"
       });

    doc.fillColor("#15803D")
       .fontSize(14)
       .text("CONFIRMED ENTRY PASS",45,395,{
         width:505,align:"center"
       });

    let y=440;

    function field(label,value){
      doc.fillColor("#64748B")
         .font("Helvetica")
         .fontSize(10)
         .text(label,65,y,{width:465});

      doc.fillColor(navy)
         .font("Helvetica-Bold")
         .fontSize(16)
         .text(String(value||"-"),65,y+16,{
            width:465,height:40,ellipsis:true
         });

      y+=68;
    }

    field("CANDIDATE NAME",candidate.fullName || candidate.name);
    field("POSITION / SUBJECT",[
      candidate.position,candidate.subject
    ].filter(Boolean).join(" - "));
    field("INTERVIEW DATE","6 January 2027");

    doc.font("Helvetica")
       .fontSize(11)
       .fillColor("#475569")
       .text(
         "Please present this pass at the main gate and report to reception for attendance verification.",
         65,650,{width:465,align:"center"}
       );

    doc.fontSize(10)
       .text(
         "This invitation is not an offer of employment.",
         65,710,{width:465,align:"center"}
       );

    doc.fontSize(9)
       .fillColor(gold)
       .text("Powered by Build With Vistar",65,765,{
         width:465,align:"center"
       });

    doc.end();
  });
}

module.exports = {createPass};
