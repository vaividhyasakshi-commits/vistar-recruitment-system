const { PDFParse } = require("pdf-parse");
const mammoth = require("mammoth");

async function parseResume(buffer, mimeType) {
  let text = "";

  if (mimeType === "application/pdf") {
    const parser = new PDFParse({ data: buffer });

    try {
      const result = await parser.getText();
      text = result.text;
    } finally {
      await parser.destroy();
    }

  } else if (
    mimeType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const result = await mammoth.extractRawText({
      buffer
    });

    text = result.value;

  } else {
    throw new Error("Unsupported resume format.");
  }

  text = text.replace(/\u0000/g, "").trim();

  return {
    text: text.slice(0, 50000),
    extractionStatus: text.length
      ? "extracted"
      : "manual_review_required"
  };
}

module.exports = { parseResume };
