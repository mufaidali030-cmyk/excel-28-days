/* Formula book for Excel 2007 (also right in every newer Excel). It starts from the Google Sheets list (book.js) and changes what Excel 2007 does in another way.
   Sixth part CSE = 1: press Ctrl + Shift + Enter in place of Enter. */
const XBOOK = (() => {
  const CSE = 'Enter ki jagah Ctrl + Shift + Enter dabaiye, phir neeche khinchiye.';
  const CHANGE = {                                   // null = not in Excel 2007
    'COUNTUNIQUE': ['Count different values', '=SUMPRODUCT((C2:C100<>"")/COUNTIF(C2:C100,C2:C100&""))', 'Alag-alag kitni cheezein hain. Jaise list mein total kitne schools hain.'],
    'COUNTIF for checkbox': null,
    'MAXIFS': ['Highest in one school', '=SUMPRODUCT(MAX((C2:C100="School A")*D2:D100))', 'School A mein sabse zyada leave kitni hai.'],
    'SUBTOTAL': ['SUBTOTAL', '=SUBTOTAL(109,D2:D100)', 'Filter lagane ke baad sirf dikhne wali rows ka total.', '109 ka matlab SUM hai. Ginne ke liye 103 likhiye.'],
    'IFS': ['IF ke andar IF', '=IF(D2>=10,"High",IF(D2>=5,"Medium","Low"))', 'Teen ya zyada jawab chahiye tab. Pehle badi shart, phir chhoti.', 'Jitne IF khole hain, last mein utne hi ) lagaiye.'],
    'SWITCH': ['Code to word', '=IF(F2="P","Present",IF(F2="A","Absent","Not marked"))', 'Code ko poore word mein badalta hai. P likha hai to Present.'],
    'IFNA': ['VLOOKUP + IFERROR', '=IFERROR(VLOOKUP(A2,Staff!A:D,2,FALSE),"Nahi mila")', 'ID mile to naam laata hai, na mile to Nahi mila likhta hai.', '', 18],
    'XLOOKUP': null,
    'Full missing list': ['Full missing list', '=IFERROR(INDEX(B$2:B$100,SMALL(IF((A$2:A$100<>"")*(COUNTIF(Sent!A$2:A$500,A$2:A$100)=0),ROW(A$2:A$100)-1),ROWS(A$1:A1))),"")', 'Jinhone abhi tak nahi bheja, unke naam ek ke neeche ek.', CSE, 0, 1],
    'INDIRECT': ['INDIRECT', '=INDIRECT("\'"&H1&"\'!D2")', 'H1 mein jis sheet ka naam likha hai, us sheet ka D2 laata hai.'],
    'FILTER': ['Names of one school', '=IFERROR(INDEX(B$2:B$100,SMALL(IF(C$2:C$100="School A",ROW(C$2:C$100)-1),ROWS(A$1:A1))),"")', 'School A ke saare naam alag list mein. Data badlega to ye bhi badlegi.', CSE + ' Sirf dekhna ho to Data > Filter aasaan hai.', 0, 1],
    'FILTER with two conditions': ['Names with two conditions', '=IFERROR(INDEX(B$2:B$100,SMALL(IF((C$2:C$100="School A")*(D$2:D$100>3),ROW(C$2:C$100)-1),ROWS(A$1:A1))),"")', 'School A ke wo naam jinki leave 3 se zyada hai.', CSE, 0, 1],
    'UNIQUE': ['List without repeats', '=IFERROR(INDEX(C$2:C$100,MATCH(0,COUNTIF(J$1:J1,C$2:C$100)+(C$2:C$100=""),0)),"")', 'Har school ka naam sirf ek baar. Ise J2 cell mein likhiye.', CSE + ' Ek hi baar chahiye to column copy karke Data > Remove Duplicates kijiye.', 0, 1],
    'SORT': ['Bade se chhota', '=LARGE(D$2:D$100,ROWS(A$1:A1))', 'Numbers ko bade se chhote order mein likhta hai. Pehle 5 rows tak khinchiye to top 5.', 'Chhote se bade ke liye SMALL.'],
    'SORT + UNIQUE': null,
    'SORTN': ['Top number ka naam', '=INDEX(B$2:B$100,MATCH(J2,D$2:D$100,0))', 'J2 mein upar wala LARGE formula hai, to ye us number ka naam laata hai.', 'Do logon ka number same ho to pehla naam hi aayega.'],
    'TRANSPOSE': ['TRANSPOSE', '=TRANSPOSE(A1:F2)', 'Row ko column aur column ko row bana deta hai.', 'Pehle 6 row x 2 column select kijiye, formula likhiye, phir Ctrl + Shift + Enter. Aasaan tareeka: Copy, phir Paste Special > Transpose.', 0, 1],
    'FLATTEN': null, 'Join two lists': null, 'CHOOSECOLS': null,
    'SEQUENCE': ['Serial number', '=IF(B2="","",ROW()-1)', 'Naam hai to serial number aata hai. Neeche tak khinch dijiye.'],
    'TEXTJOIN': ['Kai naam ek cell mein', '=B2&", "&B3&", "&B4', 'Naam jod kar ek cell mein, comma lagakar.'],
    'SPLIT': ['Last name', '=TRIM(RIGHT(SUBSTITUTE(B2," ",REPT(" ",50)),50))', 'Sirf last name nikalta hai.', 'Poora naam alag columns mein todna ho to Data > Text to Columns.'],
    'First name': ['First name', '=LEFT(B2,FIND(" ",B2&" ")-1)', 'Sirf first name nikalta hai.'],
    'TO_TEXT': ['Number to text', '=A2&""', 'Number ko text bana deta hai. Ek list mein ID text ho aur doosri mein number, tab kaam aata hai.'],
    'REGEXMATCH': ['Check mobile number', '=IFERROR(AND(LEN(A2)=10,--A2>=6000000000),FALSE)', '10 digit hain aur shuru 6, 7, 8 ya 9 se hai to TRUE.'],
    'REGEXEXTRACT': ['Part after a sign', '=TRIM(MID(C2,FIND("-",C2&"-")+1,50))', 'Dash ke baad ka hissa nikalta hai. "1204 - School A" se School A.'],
    'REGEXREPLACE': ['Remove a sign', '=SUBSTITUTE(SUBSTITUTE(A2," ",""),"-","")', 'Number ke beech ke space aur dash hata deta hai.'],
    'Days between': ['Days between', '=TODAY()-E2', 'E2 se aaj tak kitne din hue.', 'Answer date jaisa dikhe to Home mein format General kar dijiye.'],
    'DATEDIF': ['DATEDIF', '=DATEDIF(E2,TODAY(),"Y")', 'Poore saal ginta hai. Age ya service nikalne ke liye.', 'Excel is naam ka suggestion nahi dikhata, poora khud type kijiye. Mahine ke liye "M", din ke liye "D".'],
    'EDATE': ['EDATE', '=EDATE(E2,6)', 'Date mein 6 mahine jodta hai.', 'Answer number jaisa dikhe to Home mein format Date kar dijiye.'],
    'EOMONTH': ['EOMONTH', '=EOMONTH(E2,0)', 'Us mahine ki last date deta hai. -1 likhenge to pichhle mahine ki.', 'Answer number jaisa dikhe to Home mein format Date kar dijiye.'],
    'WORKDAY': ['WORKDAY', '=WORKDAY(E2,10)', 'E2 ke 10 working days baad ki date. Last date nikalne ke liye.', 'Answer number jaisa dikhe to Home mein format Date kar dijiye.'],
    'NETWORKDAYS.INTL': ['Working days, only Sunday off', '=SUMPRODUCT(--(WEEKDAY(ROW(INDIRECT(E2&":"&TODAY())))<>1))-COUNTIFS(H2:H20,">="&E2,H2:H20,"<="&TODAY())', 'Sirf Sunday aur H column ki holidays hata kar din ginta hai.', 'Holiday list mein Sunday wali date mat likhiye.'],
    'Percentage': ['Percentage', '=D2/H2', 'Hissa nikalta hai. Phir Home mein % button dabaiye.'],
  };
  const fix = f => f.replace(/(\$?[A-Z])(\$?)(\d+):(\$?[A-Z])(?![\w$])/g, '$1$2$3:$4$2100');
  const shared = BOOK.filter(g => !/^(QUERY|Ek formula|Sirf Google|Error)/.test(g[0])).map(([g, rows]) => [g.replace('filter, sort, unique', 'filter aur sort'), rows.map(r => r[0] in CHANGE ? CHANGE[r[0]] : [r[0], fix(r[1]), ...r.slice(2)]).filter(Boolean)]);
  shared[0][1].push(['Total with errors', '=SUMIF(D2:D100,">0")', 'Column mein kahin error ho tab bhi baaki numbers ka total deta hai.', 'Minus wale numbers nahi judenge.']);
  return [...shared,
  ['School-wise report', [
    ['School ka total', '=SUMIF(C$2:C$100,J2,D$2:D$100)', 'J2 mein school ka naam likhiye, us school ka total aa jayega. Neeche khinchiye to sab schools ka.'],
    ['School aur status ki ginti', '=COUNTIFS($C$2:$C$100,$J2,$F$2:$F$100,K$1)', 'J column mein schools, K1 aur L1 mein Present, Absent. Ek formula poori report bhar deta hai.', 'Neeche aur side, dono taraf khinchiye.'],
    ['Search a name', '=IFERROR(VLOOKUP("*kumar*",B2:F100,1,FALSE),"Nahi mila")', 'Naam mein kahin bhi kumar ho to pehla milne wala naam laata hai.'],
  ]],
  ['Table wale formula', [
    ['Table column total', '=SUM(Staff[Leave])', 'Staff naam ki Table ke Leave column ka total. Nayi rows apne aap jud jati hain.', 'Pehle Ctrl + T se Table banaiye, phir Design tab mein Table Name ki jagah Staff likhiye.', 2],
    ['Same row in a Table', '=Staff[[#This Row],[Leave]]*2', 'Table ke andar isi row ki Leave leta hai. Enter dabate hi poora column bhar jata hai.', 'Table ke andar hi likhiye.'],
    ['COUNTIFS in a Table', '=COUNTIFS(Staff[School],"School A",Staff[Status],"Present")', 'Column ke naam se ginti. Padhne mein bahut aasaan.'],
    ['VLOOKUP in a Table', '=VLOOKUP(A2,Staff,2,FALSE)', 'Staff Table mein ID dhoondh kar 2nd column laata hai.'],
  ]],
  ['Link aur doosri file', [
    ['Data from another file', "='[Staff.xlsx]Sheet1'!B2", 'Doosri Excel file ke cell ki value laata hai.', 'Dono file khol kar = likhiye aur doosri file ka cell click kijiye. Excel link khud bana dega.'],
    ['HYPERLINK', '=HYPERLINK("https://www.google.com","Yahan dabaiye")', 'Lamba link chhupa kar uski jagah apna text dikhata hai.'],
    ['WhatsApp link', '=HYPERLINK("https://wa.me/91"&A2,"Message bhejo")', 'A2 ke mobile number par WhatsApp chat kholta hai.', 'A2 mein sirf 10 digit ka number hona chahiye.'],
  ]],
  ['Error ka matlab', [
    ...BOOK[BOOK.length - 1][1].filter(r => !/REF|#ERROR|NAME/.test(r[0])),
    ['#NAME?', '', 'Spelling galat hai, text par " " nahi lagaya, ya wo formula Excel 2007 mein hai hi nahi (jaise XLOOKUP).'],
    ['#REF!', '', 'Formula jis cell, column ya sheet ko dhoondh raha hai wo delete ho gaya hai.'],
    ['#####', '', 'Ye asli error nahi hai. Column chhota hai, use chauda kar dijiye.'],
  ]]];
})();
