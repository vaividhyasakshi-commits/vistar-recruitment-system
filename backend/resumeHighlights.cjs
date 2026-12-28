const categories=[
 ["profile","Professional profile",/^(?:professional\s+)?(?:profile|summary|objective|career objective|about me|personal statement)\b/i,/\b(?:years? of (?:teaching|professional|work) experience|experienced (?:teacher|educator|professional)|speciali[sz](?:ation|ed|ing) in)\b/i],
 ["education","Education & qualifications",/^(?:education(?:al qualifications?)?|academic(?: background| qualifications?)?|qualifications?|degrees?)\b/i,/\b(?:b\.?\s?ed\.?|m\.?\s?ed\.?|d\.?\s?el\.?\s?ed\.?|b\.?\s?tech|m\.?\s?tech|b\.?\s?sc\.?|m\.?\s?sc\.?|b\.?\s?com\.?|m\.?\s?com\.?|m\.?\s?a\.?|b\.?\s?a\.?|mba|bca|mca|ph\.?\s?d\.?|graduat(?:e|ion)|bachelor|master(?:'s)?|diploma|university|college|degree)\b/i],
 ["experience","Work & teaching experience",/^(?:(?:professional|work|teaching|employment|career|relevant)\s+(?:experience|history)|experience|employment|career history|work history|internships?)\b/i,/\b(?:worked (?:as|at|with)|teacher at|teaching experience|years? (?:of )?experience|presently working|currently working|employed|internship|(?:TGT|PGT|PRT)\s+teacher|school teacher|lecturer|assistant professor|teaching assistant)\b/i],
 ["subjects","Teaching subjects & curriculum",/^(?:subjects?(?: taught)?|speciali[sz]ations?|curriculum|teaching areas?)\b/i,/\b(?:mathematics|maths|physics|chemistry|biology|science|english|hindi|social studies|computer science|history|geography|economics|CBSE|ICSE|IBDP|Cambridge|IGCSE|curriculum|classroom|lesson planning|pedagogy|grades?\s+\d+|classes?\s+\d+)\b/i],
 ["skills","Skills & tools",/^(?:(?:technical|professional|key|core|computer|digital|teaching|soft)\s+skills|skills|competencies|tools|technologies|expertise|strengths)\b/i,/\b(?:MS Office|Microsoft Office|Excel|PowerPoint|Google Classroom|smart board|classroom management|communication skills|teamwork|lesson planning|assessment design|Python|JavaScript|React|HTML|CSS|learning management|LMS|digital tools)\b/i],
 ["certifications","Certifications & training",/^(?:certifications?|licenses?|training|workshops?|professional development|teaching eligibility)\b/i,/\b(?:CTET|TET|NET|SET|certif(?:ied|ication|icate)|workshop|training|professional development|license)\b/i],
 ["achievements","Achievements & projects",/^(?:achievements?|awards?|honou?rs?|accomplishments?|projects?|publications?|research|responsibilities)\b/i,/\b(?:award(?:ed|s)?|achievement|recognition|published|publication|project(?:s)?|led a team|organized|organised|developed|implemented)\b/i]
];
const privateLine=/\b(?:date of birth|\bDOB\b|marital status|religion|caste|gender|nationality|father'?s? name|mother'?s? name|spouse|aadhar|aadhaar|passport|pan number|permanent address|residential address|home address|references?|referee|salary|contact(?: details)?|phone(?: number)?|mobile(?: number)?|e-?mail)\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i;
const headings=/^(?:personal details|contact details|references?|declaration|hobbies|interests|languages|address|personal information|additional information)\s*:?\s*$/i;
function extractHighlights(text){
 const result=Object.fromEntries(categories.map(([key])=>[key,[]]));
 const seen=Object.fromEntries(categories.map(([key])=>[key,new Set()]));
 let section=null, excluded=false;
 const add=(key,line)=>{
  const clean=line.trim();if(!clean||clean.length<2||privateLine.test(clean)||!/[\p{L}\p{N}]/u.test(clean))return;
  const clipped=clean.length>220?clean.slice(0,217)+"…":clean;
  const normalized=clipped.toLowerCase().replace(/\s+/g," ");
  if(result[key].length>=6||seen[key].has(normalized))return;
  seen[key].add(normalized);result[key].push(clipped);
 };
 for(const raw of String(text||"").slice(0,50000).split(/\r?\n|\r/)){
  const line=raw.replace(/^[\s•▪●◦–—*]+/,"").replace(/[\t ]+/g," ").trim();
  if(!line||/^[-_=]+$/.test(line)||/^--\s*\d+\s+of\s+\d+\s*--$/i.test(line))continue;
  if(headings.test(line)){section=null;excluded=true;continue;}
  let matched=false;
  for(const [key,,heading] of categories){
   const m=line.match(heading);
   if(!m)continue;
   const rest=line.slice(m[0].length);
   if(rest.trim()&&!/^\s*[:|–—-]/.test(rest))continue;
   section=key;excluded=false;matched=true;
   add(key,rest.replace(/^\s*[:|–—-]\s*/,""));break;
  }
  if(matched||excluded||privateLine.test(line))continue;
  if(section)add(section,line);
  for(const [key,,,pattern] of categories)if(key!==section&&pattern.test(line))add(key,line);
 }
 return categories.map(([key,label])=>({key,label,items:result[key]})).filter(x=>x.items.length);
}
function resumeFields(parsed){
 const text=String(parsed?.text||"").replace(/\u0000/g,"").trim();
 const valid=parsed?.extractionStatus==="extracted"&&text.length>0;
 const highlights=valid?(Array.isArray(parsed.highlights)?parsed.highlights:extractHighlights(text)):[];
 return {resumeText:valid?text.slice(0,12000):"",resumeHighlights:highlights,resumeSummary:valid?text.slice(0,3000):"",extractionStatus:valid?"extracted":"manual_review_required",extractionReason:valid?"":parsed?.reason||"no_text"};
}
module.exports={extractHighlights,resumeFields};
