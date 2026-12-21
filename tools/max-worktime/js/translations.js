// Textos de MAX WORKTIME en español, inglés y hebreo.
const KEY = 'max-worktime-lang';
const RAW = String.raw`
# formato: clave|español|inglés|hebreo
subtitle|Horas y salario en Israel|Hours and pay in Israel|שעות ושכר בישראל
back|MAX PAGE|MAX PAGE|MAX PAGE
language|Idioma|Language|שפה
skip|Ir al contenido|Skip to content|דילוג לתוכן
footer|Tus datos se guardan solo en este navegador. Los importes son estimaciones y no sustituyen a un asesor ni a tu תלוש שכר.|Your data stays in this browser only. Amounts are estimates and do not replace an adviser or your תלוש שכר.|הנתונים נשמרים רק בדפדפן הזה. הסכומים הם אומדן ואינם תחליף לייעוץ מקצועי או לתלוש השכר.
navDash|Panel|Dashboard|לוח בקרה
navHours|Horas|Hours|שעות
navPay|Nómina|Payroll|שכר
navSim|Simulador|Simulator|סימולטור
navProfile|Perfil|Profile|פרופיל
navLaw|Derechos|Rights|זכויות
navSlip|Analizador|Payslip check|בדיקת תלוש
navReports|Informes|Reports|דוחות
navSettings|Ajustes|Settings|הגדרות
close|Cerrar|Close|סגירה
cancel|Cancelar|Cancel|ביטול
confirm|Confirmar|Confirm|אישור
confirmTitle|Confirma la acción|Confirm action|אישור פעולה
save|Guardar|Save|שמירה
saved|Guardado|Saved|נשמר
delete|Eliminar|Delete|מחיקה
deleted|Eliminado|Deleted|נמחק
edit|Editar|Edit|עריכה
prev|Anterior|Previous|הקודם
next|Siguiente|Next|הבא
today|Hoy|Today|היום
all|Todo|All|הכול
total|Total|Total|סה"כ
hoursU|h|h|ש'
daysU|días|days|ימים
date|Fecha|Date|תאריך
month|Mes|Month|חודש
year|Año|Year|שנה
amount|Importe|Amount|סכום
concept|Concepto|Item|פריט
quantity|Cantidad|Quantity|כמות
rate|Tarifa|Rate|תעריף
note|Nota|Note|הערה
errView|No se pudo mostrar esta sección.|This section could not be displayed.|לא ניתן להציג את המסך.
errLib|No se pudo cargar {f}. Comprueba que la carpeta vendor está publicada.|Could not load {f}. Check that the vendor folder is published.|לא ניתן לטעון את {f}. יש לוודא שתיקיית vendor פורסמה.
errDb|Este navegador no permite guardar datos (¿modo privado?). Puedes usar la app, pero los cambios se perderán al cerrar.|This browser does not allow saving data (private mode?). You can use the app, but changes will be lost on close.|הדפדפן אינו מאפשר שמירת נתונים (מצב פרטי?). אפשר להשתמש, אך השינויים יאבדו בסגירה.
errSave|No se pudo guardar: {e}|Could not save: {e}|השמירה נכשלה: {e}
dashTitle|Tu mes de trabajo|Your working month|חודש העבודה שלך
dashHello|Tu mes de trabajo, {n}|Your working month, {n}|חודש העבודה שלך, {n}
dashIntro|Todo se recalcula al momento cuando registras una jornada.|Everything updates as soon as you log a shift.|הכול מתעדכן מיד עם רישום משמרת.
startTitle|Empieza por tu perfil laboral|Start with your work profile|מתחילים בפרופיל העבודה
startBody|Con tu salario y tu jornada podemos calcular bruto, deducciones y neto.|With your pay and working week we can calculate gross, deductions and net.|לפי השכר ושבוע העבודה נחשב ברוטו, ניכויים ונטו.
startBtn|Configurar mi perfil|Set up my profile|הגדרת הפרופיל
kHours|Horas trabajadas|Hours worked|שעות עבודה
planned|incluye {h} planificadas|includes {h} planned|כולל {h} מתוכננות
kGross|Bruto estimado|Estimated gross|ברוטו משוער
kNet|Neto estimado|Estimated net|נטו משוער
kOver|Horas extra|Overtime|שעות נוספות
kDays|Días trabajados|Days worked|ימי עבודה
kDed|Deducciones|Deductions|ניכויים
kEmp|Aporta la empresa|Employer adds|הפרשות מעסיק
kPay|Próximo cobro|Next payday|יום התשלום הבא
empNote|No se resta de tu neto|Not taken from your net|לא יורד מהנטו שלך
inDays|en {n} días|in {n} days|בעוד {n} ימים
isToday|es hoy|today|היום
punchIn|Fichar entrada|Clock in|כניסה
punchOut|Fichar salida|Clock out|יציאה
punchOn|Trabajando desde las {h}|Working since {h}|בעבודה מאז {h}
punchDrop|Descartar fichaje|Discard clock-in|ביטול הכניסה
punchDropQ|¿Descartar el fichaje abierto sin guardarlo?|Discard the open clock-in without saving?|לבטל את הכניסה הפתוחה בלי לשמור?
punchSaved|Jornada registrada: {h}|Shift saved: {h}|המשמרת נשמרה: {h}
dialLabel|Esfera de 24 horas con los turnos del día|24-hour dial with the day's shifts|שעון 24 שעות עם משמרות היום
dialEmpty|Sin turnos este día|No shifts this day|אין משמרות ביום זה
chDaily|Horas por día|Hours per day|שעות לפי יום
chSplit|Adónde va tu bruto|Where your gross goes|לאן הולך הברוטו
chYear|Ingresos de los últimos 12 meses|Income, last 12 months|הכנסות ב-12 החודשים האחרונים
activity|Última actividad|Latest activity|פעילות אחרונה
noEntries|Todavía no hay registros este mes.|No entries this month yet.|אין עדיין רישומים החודש.
addShift|Añadir jornada|Add shift|הוספת משמרת
addEntry|Añadir registro|Add entry|הוספת רישום
rightsNow|Derechos acumulados (estimación)|Accrued rights (estimate)|זכויות שנצברו (אומדן)
rSeniority|Antigüedad|Seniority|ותק
rYears|{y} años|{y} years|{y} שנים
rVac|Vacaciones de este año (días de trabajo)|Annual leave this year (working days)|חופשה השנה (ימי עבודה)
rVacV|{u} usados de {n}|{u} used of {n}|נוצלו {u} מתוך {n}
rSick|Saldo de enfermedad|Sick-leave balance|יתרת ימי מחלה
rRec|דמי הבראה al año|דמי הבראה per year|דמי הבראה לשנה
rRecV|{d} días · {a}|{d} days · {a}|{d} ימים · {a}
rRecWait|Desde que cumplas 1 año|After 1 full year|לאחר שנת עבודה
rSev|פיצויים en tu fondo|פיצויים in your fund|פיצויים שנצברו בקופה
rSevFull|פיצויים completos si te despiden|Full פיצויים if dismissed|פיצויים מלאים בפיטורים
rNeedStart|Añade tu fecha de inicio en el perfil para ver esta estimación.|Add your start date in the profile to see this estimate.|יש להוסיף תאריך תחילת עבודה בפרופיל.
reg|Horas normales|Regular hours|שעות רגילות
ot1|Extra 125 %|Overtime 125%|נוספות 125%
ot2|Extra 150 %|Overtime 150%|נוספות 150%
rest|Sábado / festivo 150 %|Shabbat / holiday 150%|שבת / חג 150%
restOt1|Sábado / festivo extra 175 %|Shabbat / holiday overtime 175%|נוספות בשבת / חג 175%
restOt2|Sábado / festivo extra 200 %|Shabbat / holiday overtime 200%|נוספות בשבת / חג 200%
gReg|Normales|Regular|רגילות
gOt|Extra|Overtime|נוספות
gRest|Sábado y festivo|Shabbat and holiday|שבת וחג
gNight|Noche (22:00–06:00)|Night (22:00–06:00)|לילה (22:00–06:00)
nightPrem|Plus de noche (contrato)|Night premium (contract)|תוספת לילה (חוזה)
base|Salario base|Base salary|שכר יסוד
unpaidDays|Días sin sueldo|Unpaid days|ימים ללא תשלום
sickCut|Ajuste por enfermedad|Sick-leave adjustment|התאמת מחלה
vacationPay|Vacaciones|Annual leave|דמי חופשה
sickPay|Enfermedad (días pagados)|Sick pay (paid days)|דמי מחלה (ימים משולמים)
holidayPay|Festivos no trabajados|Holiday pay|דמי חגים
travel|Transporte|Travel|נסיעות
bonus|Bonificación|Bonus|בונוס
commission|Comisión|Commission|עמלה
supplement|Complemento|Supplement|תוספת
recreation|דמי הבראה|דמי הבראה|דמי הבראה
deduction|Otra deducción autorizada|Other authorised deduction|ניכוי מותר אחר
reimbursement|Reembolso (no tributa)|Reimbursement (untaxed)|החזר הוצאות (לא חייב במס)
hoursTitle|Registro de horas|Time log|רישום שעות
hoursIntro|Toca un día para añadir un turno. Un turno que acaba antes de la hora de entrada termina al día siguiente.|Tap a day to add a shift. A shift ending before its start time ends the next day.|לחיצה על יום מוסיפה משמרת. משמרת שמסתיימת לפני שעת הכניסה מסתיימת למחרת.
vMonth|Mes|Month|חודש
vWeek|Semana|Week|שבוע
vList|Lista|List|רשימה
schedules|Horarios recurrentes|Recurring schedules|משמרות קבועות
schedNew|Nuevo horario|New schedule|משמרת קבועה חדשה
schedNone|Crea un horario y aplícalo a un mes entero con un toque.|Create a schedule and apply it to a whole month in one tap.|אפשר ליצור משמרת קבועה ולהחיל אותה על חודש שלם.
schedApply|Aplicar a {m}|Apply to {m}|החלה על {m}
schedDone|{n} jornadas añadidas, {s} omitidas por festivo o solape|{n} shifts added, {s} skipped (holiday or overlap)|נוספו {n} משמרות, {s} דולגו (חג או חפיפה)
schedDelQ|¿Eliminar este horario? Las jornadas ya creadas se conservan.|Delete this schedule? Shifts already created are kept.|למחוק את המשמרת הקבועה? המשמרות שנוצרו יישמרו.
name|Nombre|Name|שם
weekdays|Días de la semana|Weekdays|ימי השבוע
skipHol|Omitir festivos|Skip holidays|דילוג על חגים
from|Desde|From|מתאריך
until|Hasta|Until|עד תאריך
type|Tipo|Type|סוג
work|Trabajo|Work|עבודה
vacation|Vacaciones|Annual leave|חופשה
sick|Enfermedad|Sick leave|מחלה
holiday|Festivo no trabajado|Holiday, not worked|חג ללא עבודה
absence|Ausencia|Absence|היעדרות
unpaid|Permiso sin sueldo|Unpaid leave|חופשה ללא תשלום
start|Entrada|Start|כניסה
end|Salida|End|יציאה
breaks|Descansos|Breaks|הפסקות
breakMin|Minutos de descanso|Break minutes|דקות הפסקה
breakStart|Hora de inicio (opcional)|Start time (optional)|שעת התחלה (לא חובה)
breakAdd|Añadir descanso|Add break|הוספת הפסקה
breaksPaid|Descansos pagados|Paid breaks|הפסקות בתשלום
fraction|Duración|Duration|משך
fullDay|Día completo|Full day|יום מלא
halfDay|Medio día|Half day|חצי יום
nextDay|Termina al día siguiente|Ends next day|מסתיימת למחרת
preview|Así se calculará|How it will count|כך זה יחושב
delQ|¿Eliminar este registro?|Delete this entry?|למחוק את הרישום?
vDate|Indica una fecha válida.|Enter a valid date.|יש להזין תאריך תקין.
vTime|Indica hora de entrada y de salida.|Enter start and end times.|יש להזין שעת כניסה ויציאה.
vZero|La entrada y la salida no pueden ser iguales.|Start and end cannot be the same.|שעות הכניסה והיציאה זהות.
vBreak|Los minutos de descanso no son válidos.|Break minutes are not valid.|דקות ההפסקה אינן תקינות.
vBreakLong|El descanso dura tanto o más que el turno.|The break is as long as the shift or longer.|ההפסקה ארוכה מהמשמרת או שווה לה.
vBreakOut|Hay un descanso fuera del turno.|A break falls outside the shift.|יש הפסקה מחוץ למשמרת.
vBreakOverlap|Dos descansos se solapan.|Two breaks overlap.|שתי הפסקות חופפות.
vOverlap|Este turno se solapa con otro ya registrado.|This shift overlaps another one.|המשמרת חופפת למשמרת קיימת.
vWorkSameDay|Ese día ya tiene trabajo registrado. Usa medio día o elimina el turno.|That day already has work logged. Use half a day or delete the shift.|ביום זה כבר נרשמה עבודה. אפשר לבחור חצי יום או למחוק את המשמרת.
vAbsSameDay|Ese día está marcado como ausencia completa.|That day is marked as a full absence.|היום מסומן כהיעדרות מלאה.
vDup|Ya hay una ausencia registrada ese día.|An absence is already logged that day.|כבר נרשמה היעדרות ביום זה.
vNumber|Escribe un número entre {a} y {b}.|Enter a number between {a} and {b}.|יש להזין מספר בין {a} ל-{b}.
vRequired|Este campo es obligatorio.|This field is required.|שדה חובה.
vWeekdays|Elige al menos un día.|Choose at least one day.|יש לבחור יום אחד לפחות.
vRange|La fecha final es anterior a la inicial.|The end date is before the start date.|תאריך הסיום מוקדם מתאריך ההתחלה.
vYears|Escribe años de nacimiento de 4 cifras separados por comas.|Enter 4-digit birth years separated by commas.|יש להזין שנות לידה בנות 4 ספרות מופרדות בפסיקים.
rosh1|ראש השנה 1|Rosh Hashanah 1|ראש השנה א'
rosh2|ראש השנה 2|Rosh Hashanah 2|ראש השנה ב'
kippur|יום כיפור|Yom Kippur|יום כיפור
sukkot|סוכות|Sukkot|סוכות
simchat|שמחת תורה|Simchat Torah|שמחת תורה
pesach1|פסח 1|Pesach 1|פסח
pesach7|פסח 7|Pesach 7|שביעי של פסח
shavuot|שבועות|Shavuot|שבועות
atzmaut|יום העצמאות|Independence Day|יום העצמאות
custom|Festivo propio|Custom holiday|חג מותאם
shabbat|שבת|Shabbat|שבת
eve|Víspera: jornada de 7 h|Eve: 7-hour day|ערב מנוחה: יום של 7 שעות
weekTot|Semana: {h} · extra {o}|Week: {h} · overtime {o}|שבוע: {h} · נוספות {o}
weekOver|Más de 16 h extra esta semana|Over 16 overtime hours this week|מעל 16 שעות נוספות השבוע
payTitle|Nómina estimada|Estimated payslip|תלוש משוער
payIntro|Primero, lo que ganas y lo que te descuentan. Después, lo que la empresa paga aparte.|First, what you earn and what is deducted. Then, what the employer pays on top.|קודם מה מגיע לך ומה מנוכה, ואחר כך מה שהמעסיק משלם בנוסף.
earnings|Ingresos|Earnings|תשלומים
yourDed|Tus deducciones|Your deductions|הניכויים שלך
empContrib|Aportaciones de la empresa|Employer contributions|הפרשות המעסיק
empContribNote|Se pagan además de tu salario. Nunca salen de tu neto.|Paid on top of your salary. Never taken from your net.|משולמות בנוסף לשכר ואינן יורדות מהנטו.
gross|Salario bruto|Gross salary|שכר ברוטו
incomeTax|Impuesto sobre la renta (מס הכנסה)|Income tax (מס הכנסה)|מס הכנסה
ni|Seguro nacional (ביטוח לאומי)|National insurance (ביטוח לאומי)|ביטוח לאומי
health|Seguro de salud (מס בריאות)|Health tax (מס בריאות)|מס בריאות
pensionEe|Pensión, tu parte (תגמולי עובד)|Pension, your share (תגמולי עובד)|תגמולי עובד (פנסיה)
studyEe|Fondo de estudios, tu parte (קרן השתלמות)|Study fund, your share (קרן השתלמות)|קרן השתלמות – עובד
otherDed|Otras deducciones|Other deductions|ניכויים אחרים
totalDed|Total de deducciones|Total deductions|סה"כ ניכויים
net|Salario neto estimado|Estimated net salary|שכר נטו משוער
received|Recibes en el banco|Paid into your account|הסכום שייכנס לבנק
pensionEr|Pensión, empresa (תגמולי מעסיק)|Pension, employer (תגמולי מעסיק)|תגמולי מעסיק
severance|Indemnización (פיצויים)|Severance (פיצויים)|פיצויים
studyEr|Fondo de estudios, empresa|Study fund, employer|קרן השתלמות – מעסיק
niEr|ביטוח לאומי de la empresa|Employer national insurance|ביטוח לאומי מעסיק
totalEmp|Total que aporta la empresa|Total employer contributions|סה"כ הפרשות מעסיק
cost|Coste total para la empresa|Total cost to employer|עלות מעסיק כוללת
taxHow|Cómo se calcula tu impuesto|How your tax is calculated|כך מחושב המס
bracket|Tramo al {p} %|{p}% bracket|מדרגת {p}%
surtaxL|Impuesto adicional (מס יסף)|Surtax (מס יסף)|מס יסף
points|{n} puntos (נקודות זיכוי) × {v}|{n} credit points (נקודות זיכוי) × {v}|{n} נקודות זיכוי × {v}
penCredit|Crédito del 35 % por tu pensión|35% credit for your pension|זיכוי 35% על הפנסיה
localityL|Descuento por localidad (יישוב מזכה)|Eligible-locality credit (יישוב מזכה)|זיכוי יישוב מזכה
flatTax|Tipo fijo sin תיאום מס|Flat rate without תיאום מס|שיעור קבוע ללא תיאום מס
taxDue|Impuesto a pagar|Tax due|מס לתשלום
imputedL|Se añade {a} a la base imponible por aportación al fondo de estudios por encima del tope.|{a} is added to taxable income because the study-fund contribution exceeds the ceiling.|נוסף {a} להכנסה החייבת עקב הפקדה לקרן השתלמות מעל התקרה.
rulesUsed|Reglas aplicadas: impuestos desde {a}, ביטוח לאומי desde {b}|Rules applied: tax from {a}, ביטוח לאומי from {b}|כללים בשימוש: מס מ-{a}, ביטוח לאומי מ-{b}
pensionOff|La pensión todavía no es obligatoria este mes según tu fecha de inicio.|Pension is not yet mandatory this month given your start date.|לפי תאריך התחלת העבודה, חובת הפנסיה טרם חלה החודש.
adjTitle|Extras y ajustes|Extras and adjustments|תוספות והתאמות
adjAdd|Añadir extra o deducción|Add extra or deduction|הוספת תוספת או ניכוי
adjNone|Añade aquí bonos, comisiones, complementos u otras deducciones.|Add bonuses, commissions, supplements or other deductions here.|כאן מוסיפים בונוסים, עמלות, תוספות או ניכויים.
recurring|Repetir cada mes|Repeat every month|חוזר בכל חודש
pensionable|Cuenta para la pensión|Pensionable|מבוטח בפנסיה
description|Descripción|Description|תיאור
saveMonth|Guardar este mes en el historial|Save this month to history|שמירת החודש בהיסטוריה
histTitle|Historial salarial|Salary history|היסטוריית שכר
histNone|Guarda un mes para conservar sus cifras aunque cambies tu perfil o las reglas.|Save a month to keep its figures even if your profile or the rules change.|שמירת חודש משמרת את הנתונים גם אם הפרופיל או הכללים ישתנו.
realNet|Neto cobrado|Net received|נטו שהתקבל
realNetH|Lo que llegó realmente al banco|What actually reached your account|מה שנכנס בפועל לבנק
diff|Diferencia|Difference|הפרש
wProv|Las cifras de ביטוח לאומי para 2027 son provisionales: usamos las de 2026 hasta que se publiquen. Puedes elegir otro escenario en Ajustes.|The 2027 ביטוח לאומי figures are provisional: 2026 values are used until published. You can pick another scenario in Settings.|נתוני ביטוח לאומי ל-2027 זמניים: משתמשים בנתוני 2026 עד לפרסום. אפשר לבחור תרחיש אחר בהגדרות.
wEarly|Este mes es anterior a las reglas incluidas (enero de 2025). El resultado es solo orientativo.|This month predates the included rules (January 2025). Treat the result as indicative only.|החודש קודם לכללים הכלולים (ינואר 2025). התוצאה היא להמחשה בלבד.
wMin|Tu hora está por debajo del salario mínimo de adultos vigente. Compruébalo: puede haber conceptos que no estén aquí.|Your hourly value is below the current adult minimum wage. Check it: some components may not be listed here.|ערך השעה נמוך משכר המינימום לבוגרים. כדאי לבדוק: ייתכן שיש רכיבים שלא נרשמו כאן.
wDay12|Hay días de más de 12 horas, el máximo diario general.|Some days exceed 12 hours, the general daily maximum.|יש ימים מעל 12 שעות, המקסימום היומי הכללי.
wNoBreak|Hay jornadas de 6 horas o más sin descanso registrado.|Some shifts of 6 hours or more have no break logged.|יש משמרות של 6 שעות ומעלה ללא הפסקה רשומה.
wTravel|Tu transporte diario supera el máximo legal obligatorio (22,60 ₪). Es válido si lo pactaste.|Your daily travel pay is above the mandatory maximum (₪22.60). That is fine if agreed.|החזר הנסיעות היומי גבוה מהתקרה המחייבת (22.60 ₪). תקין אם סוכם.
wNiExempt|Has indicado que no pagas ביטוח לאומי. La parte de la empresa se muestra con el tipo general y puede ser distinta.|You marked yourself exempt from ביטוח לאומי. The employer share uses the general rate and may differ.|סומן פטור מדמי ביטוח לאומי. חלק המעסיק מוצג לפי השיעור הכללי וייתכן שונה.
wHol3|No se paga un festivo porque aún no tienes 3 meses de antigüedad.|A holiday is unpaid because you have under 3 months of seniority.|חג לא חושב לתשלום כי הוותק קטן מ-3 חודשים.
wHolRest|Un festivo cae en tu día de descanso y no genera pago aparte.|A holiday falls on your rest day and has no separate pay.|חג שחל ביום המנוחה אינו מזכה בתשלום נפרד.
simTitle|Simulador de salario|Salary simulator|סימולטור שכר
simIntro|Mueve los valores y verás el resultado al instante. Usa los datos fiscales de tu perfil.|Change the values and see the result instantly. It uses the tax details in your profile.|שינוי הערכים מעדכן את התוצאה מיד, לפי נתוני המס בפרופיל.
offerA|Oferta A|Offer A|הצעה א'
offerB|Oferta B|Offer B|הצעה ב'
compare|Comparar dos ofertas|Compare two offers|השוואת שתי הצעות
useProfile|Copiar de mi perfil|Copy from my profile|העתקה מהפרופיל
copyA|Copiar la oferta A|Copy offer A|העתקת הצעה א'
fullMonth|Mes completo|Full month|חודש מלא
halfMonth|Medio mes|Half month|חצי חודש
hourly|Por hora|Hourly|שעתי
monthly|Mensual|Monthly|חודשי
payHour|Salario por hora|Hourly pay|שכר לשעה
payMonth|Salario mensual|Monthly pay|שכר חודשי
simDays|Días normales al mes|Regular days per month|ימים רגילים בחודש
simHours|Horas por día|Hours per day|שעות ליום
simOt1|Horas extra añadidas al 125 %|Added overtime at 125%|שעות נוספות 125%
simOt2|Horas extra añadidas al 150 %|Added overtime at 150%|שעות נוספות 150%
simSat|Sábados trabajados|Shabbat shifts|משמרות שבת
simNight|Turnos nocturnos|Night shifts|משמרות לילה
simNightP|Plus de noche del contrato (%)|Contract night premium (%)|תוספת לילה בחוזה (%)
simTravel|Transporte por día|Travel per day|נסיעות ליום
simBonus|Bono mensual|Monthly bonus|בונוס חודשי
simPension|Con pensión|With pension|עם פנסיה
simStudy|Con קרן השתלמות|With קרן השתלמות|עם קרן השתלמות
simPerHour|Neto por hora trabajada|Net per hour worked|נטו לשעת עבודה
simSaving|Ahorro a tu nombre (pensión, פיצויים, fondo)|Savings in your name (pension, פיצויים, fund)|חיסכון על שמך (פנסיה, פיצויים, קרן)
simBetter|{o} deja {a} más de neto al mes.|{o} leaves {a} more net per month.|{o} משאירה {a} יותר נטו בחודש.
simEqual|Las dos ofertas dejan el mismo neto.|Both offers leave the same net.|שתי ההצעות משאירות אותו נטו.
simWarnOt|Cada día por encima de la jornada legal suma horas extra automáticamente.|Each day beyond the legal working day adds overtime automatically.|כל יום מעבר ליום העבודה החוקי מוסיף שעות נוספות אוטומטית.
profTitle|Perfil laboral|Work profile|פרופיל עבודה
profIntro|Solo pedimos lo que cambia el cálculo. Nada sale de tu navegador.|We only ask for what changes the calculation. Nothing leaves your browser.|מבקשים רק מה שמשפיע על החישוב. דבר אינו יוצא מהדפדפן.
secJob|Trabajo|Job|עבודה
secPay|Salario|Pay|שכר
secTime|Jornada y descanso|Working time and rest|זמני עבודה ומנוחה
secTax|Impuestos|Tax|מס
secSave|Pensión y ahorro|Pension and savings|פנסיה וחיסכון
company|Empresa|Company|מקום עבודה
position|Puesto|Position|תפקיד
startDate|Fecha de inicio|Start date|תאריך תחילת עבודה
contract|Tipo de contrato|Contract type|סוג חוזה
cFull|Jornada completa|Full time|משרה מלאה
cPart|Jornada parcial|Part time|משרה חלקית
cTemp|Temporal|Temporary|זמני
cAgency|Empresa de trabajo temporal|Agency worker|עובד קבלן
payType|Forma de pago|Pay basis|אופן תשלום
payday|Día de cobro|Payday|יום תשלום
paydayH|La ley permite pagar hasta el día 9 del mes siguiente.|The law allows payment until the 9th of the next month.|החוק מאפשר תשלום עד ה-9 בחודש שלאחר מכן.
travelDay|Transporte por día trabajado|Travel per working day|נסיעות ליום עבודה
travelH|El máximo legal obligatorio es 22,60 ₪ al día.|The mandatory legal maximum is ₪22.60 a day.|התקרה המחייבת בחוק היא 22.60 ₪ ליום.
nightP|Plus de noche del contrato (%)|Contract night premium (%)|תוספת לילה בחוזה (%)
nightPH|La ley no fija un plus de noche general; acorta la jornada a 7 h. Déjalo en 0 si no lo tienes.|The law sets no general night premium; it shortens the day to 7 h. Leave 0 if you have none.|החוק אינו קובע תוספת לילה כללית אלא מקצר את היום ל-7 שעות. אם אין, להשאיר 0.
weekLen|Días por semana|Days per week|ימי עבודה בשבוע
days5|5 días|5 days|5 ימים
days6|6 días|6 days|6 ימים
weekH|Horas semanales de tu contrato|Contract hours per week|שעות שבועיות בחוזה
shortDayL|Día corto de la semana|Short day of the week|היום המקוצר בשבוע
shortDayH|Con 5 días y 42 h, un día es de 7,6 h y el resto de 8,6 h.|With 5 days and 42 h, one day is 7.6 h and the rest 8.6 h.|בשבוע של 5 ימים ו-42 שעות, יום אחד הוא 7.6 שעות והשאר 8.6.
thrL|Jornada diaria pactada (horas)|Agreed daily hours|שעות יומיות מוסכמות
thrH|Déjalo vacío para usar la jornada legal.|Leave empty to use the legal day.|להשאיר ריק לשימוש ביום החוקי.
restDayQ|Día de descanso semanal|Weekly rest day|יום המנוחה השבועי
holSet|Festivos|Holidays|חגים
holJewish|Calendario judío (9 días)|Jewish calendar (9 days)|לוח עברי (9 ימים)
holOwn|Mi propia lista|My own list|רשימה אישית
holList|Festivos propios|Custom holidays|חגים מותאמים
holAdd|Añadir festivo|Add holiday|הוספת חג
restM|Inicio y fin de שבת|Shabbat start and end|כניסת ויציאת שבת
restAuto|Automático por puesta de sol (Jerusalén)|Automatic by sunset (Jerusalem)|אוטומטי לפי שקיעה (ירושלים)
restFixed|Horas fijas|Fixed times|שעות קבועות
restS|Empieza (viernes)|Starts (Friday)|כניסה (שישי)
restE|Termina (sábado)|Ends (Saturday)|יציאה (שבת)
mainJobQ|Este es mi empleo principal|This is my main job|זו העבודה העיקרית שלי
employersQ|Número de empleadores|Number of employers|מספר מעסיקים
taxModeL|Cómo te aplican el impuesto|How tax is applied|אופן ניכוי המס
tmBr|Tramos normales con mis puntos|Regular brackets with my points|מדרגות רגילות עם נקודות זיכוי
tmFlat|Porcentaje fijo (sin תיאום מס o según tu certificado)|Fixed percentage (no תיאום מס or per your certificate)|אחוז קבוע (ללא תיאום מס או לפי אישור)
taxRateL|Porcentaje de impuesto|Tax percentage|אחוז מס
secondJob|Con un segundo empleo sin תיאום מס la empresa retiene el máximo (47 %) y ביטוח לאומי completo.|For a second job without תיאום מס the employer withholds the top rate (47%) and full ביטוח לאומי.|בעבודה שנייה ללא תיאום מס ינוכה המס המרבי (47%) וביטוח לאומי בשיעור מלא.
niModeL|ביטוח לאומי|ביטוח לאומי|ביטוח לאומי
niReg|Trabajador residente, de 18 años a jubilación|Resident employee, 18 to retirement|עובד תושב, מגיל 18 עד פרישה
niFull|Segundo empleo sin coordinación: tipo completo|Second job without coordination: full rate|עבודה שנייה ללא תיאום: שיעור מלא
niEx|Exento (menor de 18 o cobra קצבת אזרח ותיק)|Exempt (under 18 or receiving old-age pension)|פטור (מתחת ל-18 או מקבל קצבת אזרח ותיק)
gender|Sexo a efectos fiscales|Sex for tax purposes|מין לצורכי מס
gM|Hombre|Male|זכר
gF|Mujer|Female|נקבה
gN|Prefiero no indicarlo|Prefer not to say|לא לציין
birth|Año de nacimiento|Birth year|שנת לידה
birthH|Solo para la edad de inicio de la pensión.|Only used for the pension starting age.|משמש רק לגיל תחילת הפנסיה.
kids|Años de nacimiento de tus hijos|Your children's birth years|שנות הלידה של הילדים
kidsH|Ejemplo: 2019, 2024. Déjalo vacío si no tienes.|Example: 2019, 2024. Leave empty if none.|לדוגמה: 2019, 2024. להשאיר ריק אם אין.
kidsMain|Recibo la קצבת ילדים|I receive the קצבת ילדים|אני מקבל/ת את קצבת הילדים
single|Familia monoparental|Single parent|הורה יחיד
resident|Residente en Israel|Israeli resident|תושב/ת ישראל
ptsMode|נקודות זיכוי|נקודות זיכוי|נקודות זיכוי
ptsAuto|Calcular por mí|Calculate for me|חישוב אוטומטי
ptsManual|Escribir las de mi תלוש|Enter those on my תלוש|לפי התלוש שלי
ptsL|Puntos en tu תלוש|Points on your תלוש|נקודות בתלוש
ptsExtra|Puntos adicionales|Additional points|נקודות נוספות
ptsExtraH|Nuevo inmigrante, exsoldado, título académico…|New immigrant, discharged soldier, degree…|עולה חדש, חייל משוחרר, תואר אקדמי…
ptsNow|Tienes {n} puntos: {a} menos de impuesto al mes.|You have {n} points: {a} less tax per month.|יש לך {n} נקודות: {a} פחות מס בחודש.
ptResident|Residente|Resident|תושב
ptWoman|Mujer|Woman|אישה
ptKids|Hijos|Children|ילדים
ptSingle|Monoparental|Single parent|הורה יחיד
ptExtra|Adicionales|Additional|נוספות
ptManual|Indicados por ti|Entered by you|הוזנו ידנית
locPct|Descuento por localidad (%)|Locality credit (%)|הנחת יישוב מזכה (%)
locCap|Tope anual de ese descuento|Annual ceiling for that credit|תקרה שנתית להנחה
locH|Solo si vives en un יישוב מזכה. Lo encuentras en el folleto de Hacienda.|Only if you live in a יישוב מזכה. See the Tax Authority booklet.|רק לתושבי יישוב מזכה. מופיע בחוברת רשות המסים.
penMode|Pensión|Pension|פנסיה
penAuto|Automático según la ley|Automatic per law|אוטומטי לפי החוק
penOn|Ya tengo aportaciones|Already contributing|יש הפרשות
penOff|Sin aportaciones|No contributions|אין הפרשות
penPrior|Ya tenía pensión al empezar|I had a pension when I started|הייתה לי פנסיה בתחילת העבודה
penH|Sin pensión previa empieza a los 6 meses; con pensión previa, se aplica desde el tercer mes.|Without prior pension it starts after 6 months; with one, it is applied from month three.|ללא ביטוח קודם – לאחר 6 חודשים; עם ביטוח קודם – מהחודש השלישי.
penEe|Tu parte (%)|Your share (%)|חלק העובד (%)
penEr|Parte de la empresa (%)|Employer share (%)|חלק המעסיק (%)
sevP|פיצויים (%)|פיצויים (%)|פיצויים (%)
sevH|Mínimo 6 %. Con 8,33 % queda cubierto todo el despido.|Minimum 6%. At 8.33% full severance is covered.|מינימום 6%. ב-8.33% מכוסים מלוא הפיצויים.
penBase|La pensión se calcula sobre|Pension is based on|בסיס הפנסיה
pbBase|Salario base, sin extras ni transporte|Base pay, without overtime or travel|שכר בסיס ללא נוספות ונסיעות
pbAll|Todo el bruto|Entire gross|כל הברוטו
studyOnQ|Tengo קרן השתלמות|I have a קרן השתלמות|יש לי קרן השתלמות
studyCapQ|Aportar solo hasta el tope exento (15.712 ₪)|Contribute only up to the exempt ceiling (₪15,712)|הפקדה רק עד התקרה הפטורה (15,712 ₪)
sickD1|La empresa paga la enfermedad desde el primer día|Employer pays sick leave from day one|המעסיק משלם מחלה מהיום הראשון
lawTitle|Derechos laborales en Israel|Labor rights in Israel|זכויות עובדים בישראל
lawIntro|Mínimos generales del sector privado. Un convenio, una orden sectorial o tu contrato pueden mejorarlos.|General private-sector minimums. A collective agreement, sector order or your contract may improve them.|זכויות מינימום כלליות במגזר הפרטי. הסכם קיבוצי, צו ענפי או חוזה עשויים להיטיב.
lawSearch|Buscar un derecho|Search a right|חיפוש זכות
lawNone|No hay resultados para esa búsqueda.|No results for that search.|אין תוצאות לחיפוש.
lReq|Requisitos|Requirements|תנאים
lVal|Cifras|Figures|נתונים
lExc|Excepciones|Exceptions|חריגים
lEff|Vigente desde {d}|In force from {d}|בתוקף מ-{d}
lSrc|Fuentes|Sources|מקורות
lOfficial|Oficial|Official|רשמי
lRef|Consulta|Reference|מידע נוסף
lChecked|Revisado el {d}|Checked on {d}|נבדק ב-{d}
slipTitle|Analizador de nóminas|Payslip analyzer|בדיקת תלוש שכר
slipIntro|Sube tu תלוש en PDF o foto. Se lee en tu dispositivo: el archivo no se envía a ningún servidor.|Upload your תלוש as a PDF or photo. It is read on your device: the file is never sent to a server.|העלאת תלוש כקובץ PDF או תמונה. הקריאה מתבצעת במכשיר והקובץ אינו נשלח לשום שרת.
slipPick|PDF o imagen (máx. 20 MB)|PDF or image (max 20 MB)|PDF או תמונה (עד 20MB)
slipMonth|Mes de la nómina|Payslip month|חודש התלוש
slipRead|Leer nómina|Read payslip|קריאת התלוש
slipReading|Leyendo el documento…|Reading the document…|קורא את המסמך…
slipOcr|Reconociendo texto: {p} %|Recognising text: {p}%|מזהה טקסט: {p}%
slipBad|Ese archivo no es un PDF ni una imagen compatible.|That file is not a supported PDF or image.|הקובץ אינו PDF או תמונה נתמכת.
slipBig|El archivo supera 20 MB.|The file is over 20 MB.|הקובץ גדול מ-20MB.
slipFail|No se pudo leer el archivo: {e}|Could not read the file: {e}|קריאת הקובץ נכשלה: {e}
slipLocked|El PDF tiene contraseña. Quítala o sube una captura.|The PDF is password-protected. Remove it or upload a screenshot.|הקובץ מוגן בסיסמה. יש להסיר אותה או להעלות צילום.
slipFields|Revisa los datos leídos|Check the figures found|בדיקת הנתונים שזוהו
slipFieldsH|La lectura automática puede fallar. Corrige lo que no coincida con el papel antes de comparar.|Automatic reading can fail. Fix anything that does not match the paper before comparing.|הזיהוי האוטומטי עלול לטעות. יש לתקן לפני ההשוואה.
slipFound|Leídos {n} de {m} datos|Found {n} of {m} figures|זוהו {n} מתוך {m} נתונים
slipCompare|Comparación con tus registros|Comparison with your records|השוואה לרישומים שלך
slipOnPaper|En la nómina|On payslip|בתלוש
slipCalc|Calculado|Calculated|מחושב
slipOk|Coincide|Matches|תואם
slipDiff|Revisar|Review|לבדיקה
slipNoData|Sin dato|No data|אין נתון
slipDisclaimer|Una diferencia no significa que haya un error ni una infracción: puede venir de un convenio, un ajuste anual o un dato que falte aquí. Pregunta primero a quien prepara las nóminas.|A difference does not mean an error or a violation: it may come from an agreement, an annual adjustment or missing data here. Ask payroll first.|הפרש אינו מעיד בהכרח על טעות או הפרה: ייתכן שמקורו בהסכם, בהתאמה שנתית או בנתון חסר. כדאי לפנות תחילה לחשב/ת השכר.
slipText|Ver texto leído|Show text found|הצגת הטקסט שזוהה
slipManual|Escribir los datos a mano|Enter figures by hand|הזנה ידנית
slipNoEntries|No tienes horas registradas en {m}, así que la comparación de horas no será útil.|You have no hours logged in {m}, so comparing hours will not help.|אין שעות רשומות ב-{m}, ולכן השוואת השעות אינה מועילה.
slipHours|Horas normales|Regular hours|שעות רגילות
slipOt1|Horas al 125 %|Hours at 125%|שעות 125%
slipOt2|Horas al 150 %|Hours at 150%|שעות 150%
slipNet|Neto|Net|נטו
slipDed|Total de deducciones|Total deductions|סה"כ ניכויים
repTitle|Informes|Reports|דוחות
repIntro|Vista previa de lo que vas a exportar. PDF para enseñar, XLSX y CSV para trabajar con los datos.|Preview of what you will export. PDF to share, XLSX and CSV to work with the data.|תצוגה מקדימה של הייצוא. PDF להצגה, XLSX ו-CSV לעבודה עם הנתונים.
repMonth|Informe mensual|Monthly report|דוח חודשי
repYear|Informe anual|Annual report|דוח שנתי
repDone|{f} descargado|{f} downloaded|{f} הורד
repLog|Informes generados|Generated reports|דוחות שנוצרו
repAgain|Volver a abrir|Open again|פתיחה מחדש
repCmp|Comparación con {m}|Compared with {m}|השוואה ל-{m}
repCal|Calendario|Calendar|לוח חודשי
repDetail|Detalle de jornadas|Shift detail|פירוט משמרות
repSummary|Resumen|Summary|סיכום
repCum|Acumulado en el año|Year to date|מצטבר לשנה
repEmpty|No hay registros en este periodo.|There are no entries in this period.|אין רישומים בתקופה זו.
file|Archivo|File|קובץ
hoursTot|Horas|Hours|שעות
setTitle|Ajustes|Settings|הגדרות
setLang|Idioma de la aplicación|App language|שפת היישום
setNi|ביטוח לאומי en 2027|ביטוח לאומי in 2027|ביטוח לאומי ב-2027
setNiH|El 17-12-2026 Hacienda publicó un borrador para prorrogar un año la subida temporal. Si no se aprueba, los tipos bajan al nivel de 2024.|On 17 Dec 2026 the Finance Ministry published a draft to extend the temporary increase for a year. If not approved, rates return to 2024 levels.|ב-17.12.2026 פרסם האוצר טיוטה להארכת ההעלאה הזמנית בשנה. אם לא תאושר, השיעורים יחזרו לרמת 2024.
niExt|Prórroga aprobada (1,04 % / 4,51 %)|Extension approved (1.04% / 4.51%)|ההארכה תאושר (1.04% / 4.51%)
niExp|Sin prórroga (0,40 % / 3,55 %)|Not extended (0.40% / 3.55%)|ללא הארכה (0.40% / 3.55%)
setRules|Reglas legales|Legal rules|כללים חוקיים
setRulesH|Cuando cambie una cifra oficial, añade una versión con su fecha. Los meses anteriores siguen usando la suya.|When an official figure changes, add a version with its date. Earlier months keep their own.|כשנתון רשמי משתנה, מוסיפים גרסה עם תאריך. חודשים קודמים ממשיכים לפי הגרסה שלהם.
ruleNew|Nueva versión|New version|גרסה חדשה
ruleFrom|Vigente desde|In force from|בתוקף מ
ruleDelQ|¿Eliminar esta versión que añadiste?|Delete this version you added?|למחוק את הגרסה שהוספת?
stOfficial|Oficial|Official|רשמי
stProvisional|Provisional|Provisional|זמני
stCustom|Añadida por ti|Added by you|הוספה אישית
stCurrent|Vigente hoy|Current|בתוקף היום
dIncomeTax|Impuesto sobre la renta|Income tax|מס הכנסה
dNationalInsurance|ביטוח לאומי y salud|ביטוח לאומי and health|ביטוח לאומי ובריאות
dMinimumWage|Salario mínimo|Minimum wage|שכר מינימום
dWorkingTime|Jornada y horas extra|Working time and overtime|שעות עבודה ונוספות
dPension|Pensión|Pension|פנסיה
dRecreation|דמי הבראה|דמי הבראה|דמי הבראה
dSick|Enfermedad|Sick leave|מחלה
dTravel|Transporte|Travel|נסיעות
setBackup|Copias de seguridad|Backups|גיבויים
setBackupH|Se guarda todo automáticamente y se hace una copia diaria en este navegador. Descarga un archivo de vez en cuando: si borras los datos del navegador, también se borran las copias.|Everything saves automatically with a daily copy in this browser. Download a file now and then: clearing browser data also clears the copies.|הכול נשמר אוטומטית ועותק יומי נשמר בדפדפן. כדאי להוריד קובץ מדי פעם: ניקוי נתוני הדפדפן מוחק גם את העותקים.
bkExport|Descargar copia|Download backup|הורדת גיבוי
bkImport|Restaurar desde archivo|Restore from file|שחזור מקובץ
bkRestore|Restaurar|Restore|שחזור
bkNone|Aún no hay copias automáticas.|No automatic copies yet.|אין עדיין עותקים אוטומטיים.
bkQ|Se reemplazarán los datos actuales por los de la copia. Antes guardaremos una copia de lo que tienes ahora.|Current data will be replaced by the backup. A copy of what you have now is saved first.|הנתונים הנוכחיים יוחלפו בגיבוי. לפני כן יישמר עותק של המצב הנוכחי.
bkOk|Datos restaurados|Data restored|הנתונים שוחזרו
bkBad|Ese archivo no es una copia de MAX WORKTIME.|That file is not a MAX WORKTIME backup.|הקובץ אינו גיבוי של MAX WORKTIME.
wipe|Borrar todos mis datos|Delete all my data|מחיקת כל הנתונים
wipeQ|Se borrarán el perfil, los registros, el historial y las copias de este navegador. No se puede deshacer.|Your profile, entries, history and copies in this browser will be deleted. This cannot be undone.|הפרופיל, הרישומים, ההיסטוריה והעותקים בדפדפן יימחקו. לא ניתן לבטל.
method|Cómo calculamos|How we calculate|כך אנחנו מחשבים
methodT|Horas extra diarias y semanales según la ley, 7 h de noche y en vísperas, y sábado o festivo al 150/175/200 %. Impuesto mes a mes con los tramos vigentes; tu תלוש puede variar si la empresa calcula de forma acumulada durante el año. Vacaciones, enfermedad y festivos se pagan con tu jornada media diaria.|Daily and weekly overtime per law, 7 h at night and on eves, and Shabbat or holidays at 150/175/200%. Tax is monthly using the brackets in force; your תלוש may differ if your employer calculates cumulatively over the year. Leave, sick and holiday pay use your average daily hours.|שעות נוספות יומיות ושבועיות לפי החוק, 7 שעות בלילה ובערבי מנוחה, ושבת או חג לפי 150/175/200%. המס חודשי לפי המדרגות בתוקף; ייתכן הבדל מהתלוש אם המעסיק מחשב במצטבר. חופשה, מחלה וחג לפי ממוצע השעות היומי.
rv_b1|Tramo 1 hasta|Bracket 1 up to|מדרגה 1 עד
rv_r1|Tramo 1 (%)|Bracket 1 (%)|מדרגה 1 (%)
rv_b2|Tramo 2 hasta|Bracket 2 up to|מדרגה 2 עד
rv_r2|Tramo 2 (%)|Bracket 2 (%)|מדרגה 2 (%)
rv_b3|Tramo 3 hasta|Bracket 3 up to|מדרגה 3 עד
rv_r3|Tramo 3 (%)|Bracket 3 (%)|מדרגה 3 (%)
rv_b4|Tramo 4 hasta|Bracket 4 up to|מדרגה 4 עד
rv_r4|Tramo 4 (%)|Bracket 4 (%)|מדרגה 4 (%)
rv_b5|Tramo 5 hasta|Bracket 5 up to|מדרגה 5 עד
rv_r5|Tramo 5 (%)|Bracket 5 (%)|מדרגה 5 (%)
rv_r6|Tramo 6 (%)|Bracket 6 (%)|מדרגה 6 (%)
rv_surtaxFrom|מס יסף desde|מס יסף from|מס יסף מעל
rv_surtax|מס יסף (%)|מס יסף (%)|מס יסף (%)
rv_creditPoint|Valor de נקודת זיכוי|נקודת זיכוי value|ערך נקודת זיכוי
rv_pensionCredit|Crédito por pensión (%)|Pension credit (%)|זיכוי פנסיה (%)
rv_pensionCreditCap|Salario máximo para ese crédito|Salary ceiling for that credit|תקרת שכר לזיכוי
rv_pensionCreditPct|Aportación máxima con crédito (%)|Max contribution with credit (%)|הפקדה מרבית לזיכוי (%)
rv_studyCap|Tope de קרן השתלמות|קרן השתלמות ceiling|תקרת קרן השתלמות
rv_threshold|Umbral del tipo reducido|Reduced-rate threshold|תקרת שיעור מופחת
rv_ceiling|Tope de cotización|Contribution ceiling|תקרת הכנסה לדמי ביטוח
rv_niLow|ביטוח לאומי reducido (%)|ביטוח לאומי reduced (%)|ביטוח לאומי מופחת (%)
rv_niHigh|ביטוח לאומי completo (%)|ביטוח לאומי full (%)|ביטוח לאומי מלא (%)
rv_healthLow|Salud reducido (%)|Health reduced (%)|בריאות מופחת (%)
rv_healthHigh|Salud completo (%)|Health full (%)|בריאות מלא (%)
rv_erLow|Empresa reducido (%)|Employer reduced (%)|מעסיק מופחת (%)
rv_erHigh|Empresa completo (%)|Employer full (%)|מעסיק מלא (%)
rv_month|Al mes|Per month|לחודש
rv_hour182|Por hora (182 h/mes)|Per hour (182 h/month)|לשעה (182 שעות)
rv_hour186|Por hora (186 h/mes)|Per hour (186 h/month)|לשעה (186 שעות)
rv_weekly|Horas semanales|Weekly hours|שעות שבועיות
rv_monthHours|Horas al mes|Monthly hours|שעות חודשיות
rv_day6|Jornada diaria, 6 días|Daily hours, 6-day week|יום עבודה, 6 ימים
rv_day5|Jornada diaria, 5 días|Daily hours, 5-day week|יום עבודה, 5 ימים
rv_day5short|Día corto, 5 días|Short day, 5-day week|יום מקוצר, 5 ימים
rv_eve|Víspera de descanso o festivo|Eve of rest or holiday|ערב מנוחה או חג
rv_night|Jornada nocturna|Night shift|משמרת לילה
rv_nightMin|Horas entre 22:00 y 06:00 para ser nocturna|Hours between 22:00 and 06:00 to count as night|שעות בין 22:00 ל-06:00 להגדרת לילה
rv_tier1Hours|Primeras horas extra (número)|First overtime hours (number)|שעות נוספות ראשונות (מספר)
rv_ot1|Primeras horas extra (%)|First overtime hours (%)|שעות נוספות ראשונות (%)
rv_ot2|Siguientes horas extra (%)|Further overtime hours (%)|שעות נוספות הבאות (%)
rv_rest|Sábado o festivo (%)|Shabbat or holiday (%)|שבת או חג (%)
rv_restOt1|Sábado, primeras extra (%)|Shabbat, first overtime (%)|שבת, נוספות ראשונות (%)
rv_restOt2|Sábado, siguientes extra (%)|Shabbat, further overtime (%)|שבת, נוספות הבאות (%)
rv_maxDay|Máximo diario con extra (h)|Daily maximum with overtime (h)|מקסימום יומי כולל נוספות
rv_maxWeekOt|Máximo de extra por semana (h)|Weekly overtime maximum (h)|מקסימום נוספות בשבוע
rv_employee|Trabajador (%)|Employee (%)|עובד (%)
rv_employer|Empresa (%)|Employer (%)|מעסיק (%)
rv_severance|פיצויים (%)|פיצויים (%)|פיצויים (%)
rv_waitNew|Meses de espera sin pensión previa|Waiting months, no prior pension|חודשי המתנה ללא ביטוח קודם
rv_waitPrior|Meses de espera con pensión previa|Waiting months with prior pension|חודשי המתנה עם ביטוח קודם
rv_ageM|Edad mínima, hombres|Minimum age, men|גיל מינימלי, גברים
rv_ageF|Edad mínima, mujeres|Minimum age, women|גיל מינימלי, נשים
rv_day|Por día|Per day|ליום
rv_perMonth|Días por mes trabajado|Days per month worked|ימים לחודש עבודה
rv_cap|Acumulación máxima (días)|Maximum accrual (days)|צבירה מרבית (ימים)
rv_day1|Día 1 (%)|Day 1 (%)|יום 1 (%)
rv_day23|Días 2 y 3 (%)|Days 2 and 3 (%)|ימים 2–3 (%)
rv_day4|Desde el día 4 (%)|From day 4 (%)|מהיום הרביעי (%)
rv_dayMax|Máximo por día|Maximum per day|תקרה יומית
fileMode|Has abierto el archivo directamente. Funciona, pero leer nóminas con OCR y exportar PDF necesita la versión publicada en la web.|You opened the file directly. It works, but payslip OCR and PDF export need the published web version.|הקובץ נפתח ישירות. היישום פועל, אך זיהוי תלושים וייצוא PDF דורשים את הגרסה המפורסמת באינטרנט.
`;

/* ---------- Motor de idiomas ---------- */
const IDX = { es: 0, en: 1, he: 2 }, DICT = {};
for (const line of RAW.split('\n')) { const s = line.trim(); if (!s || s.startsWith('#')) continue; const [k, ...v] = s.split('|'); DICT[k] = v; }
const subs = new Set();
const safe = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } } };
const detect = () => { const s = safe.get(KEY); if (s in IDX) return s; for (const l of navigator.languages || [navigator.language || '']) { const c = l.slice(0, 2).toLowerCase().replace('iw', 'he'); if (c in IDX) return c; } return 'es'; };
let lang = typeof navigator === 'undefined' ? 'es' : detect();
export const getLang = () => lang;
export const isRTL = () => lang === 'he';
export const locale = (l = lang) => ({ es: 'es-ES', en: 'en-GB', he: 'he-IL' }[l]);
export function t(k, vars, l = lang) { let s = DICT[k]?.[IDX[l]] ?? DICT[k]?.[0] ?? k; if (vars) for (const n in vars) s = s.replaceAll('{' + n + '}', vars[n]); return s; }
export const has = k => k in DICT;
export const onLang = f => subs.add(f);
export function applyLang() { document.documentElement.lang = lang; document.documentElement.dir = isRTL() ? 'rtl' : 'ltr'; }
export function setLang(l) { if (!(l in IDX) || l === lang) return; lang = l; safe.set(KEY, l); applyLang(); subs.forEach(f => f(l)); }
export const _dict = DICT;
