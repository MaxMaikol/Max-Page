// Textos de MAX SPEED TEST en español, inglés y hebreo.
const KEY = 'max-speedtest-lang';
const RAW = String.raw`
# formato: clave|español|inglés|hebreo
subtitle|Mide y diagnostica tu conexión|Measure and diagnose your connection|מדידה ואבחון של החיבור
language|Idioma|Language|שפה
skip|Ir al contenido|Skip to content|דילוג לתוכן
footer|Todas las cifras son mediciones hechas desde este navegador. El historial se guarda solo en este dispositivo.|All figures are measurements made from this browser. History is stored only on this device.|כל הנתונים נמדדו מהדפדפן הזה. ההיסטוריה נשמרת רק במכשיר זה.
navTest|Prueba|Test|בדיקה
navServers|Servidores|Servers|שרתים
navWifi|Wi-Fi|Wi-Fi|Wi-Fi
navMonitor|Monitor|Monitor|ניטור
navDns|DNS|DNS|DNS
navDiag|Diagnóstico|Diagnostics|אבחון
navIp|IP y seguridad|IP & security|IP ואבטחה
navUse|Juegos y vídeo|Gaming & video|משחקים ווידאו
navHist|Historial|History|היסטוריה
navSettings|Ajustes|Settings|הגדרות
close|Cerrar|Close|סגירה
cancel|Cancelar|Cancel|ביטול
confirm|Confirmar|Confirm|אישור
confirmTitle|Confirma la acción|Confirm action|אישור פעולה
save|Guardar|Save|שמירה
saved|Guardado|Saved|נשמר
delete|Eliminar|Delete|מחיקה
edit|Editar|Edit|עריכה
add|Añadir|Add|הוספה
date|Fecha|Date|תאריך
time|Hora|Time|שעה
errView|No se pudo mostrar esta sección.|This section could not be displayed.|לא ניתן להציג את המסך.
errLib|No se pudo cargar {f}. Comprueba que la carpeta vendor está publicada.|Could not load {f}. Check that the vendor folder is published.|לא ניתן לטעון את {f}. יש לוודא שתיקיית vendor פורסמה.
errDb|Este navegador no permite guardar datos (¿modo privado?). Puedes medir, pero no habrá historial.|This browser does not allow saving data (private mode?). You can test, but there will be no history.|הדפדפן אינו מאפשר שמירת נתונים (מצב פרטי?). אפשר למדוד, אך לא תישמר היסטוריה.
errSave|No se pudo guardar: {e}|Could not save: {e}|השמירה נכשלה: {e}
testTitle|Prueba de velocidad|Speed test|בדיקת מהירות
start|START TEST|START TEST|START TEST
stop|STOP TEST|STOP TEST|STOP TEST
ready|Listo para medir|Ready to measure|מוכן למדידה
phPing|Midiendo latencia|Measuring latency|מודד השהיה
phDown|Midiendo descarga|Measuring download|מודד הורדה
phUp|Midiendo subida|Measuring upload|מודד העלאה
phEnd|Cerrando medición|Finishing up|מסיים מדידה
phDone|Prueba terminada|Test complete|הבדיקה הסתיימה
stopped|Prueba detenida. No se ha guardado.|Test stopped. Nothing was saved.|הבדיקה נעצרה ולא נשמרה.
warm|calentando la conexión, aún no cuenta|warming up, not counted yet|חימום החיבור, עדיין לא נספר
mDown|Descarga|Download|הורדה
mUp|Subida|Upload|העלאה
mPing|Ping|Ping|פינג
mJitter|Jitter|Jitter|ריצוד
mLoss|Pérdida de paquetes|Packet loss|אובדן חבילות
mLoaded|Latencia bajo carga|Loaded latency|השהיה בעומס
mStab|Estabilidad|Stability|יציבות
mMax|Máxima|Peak|שיא
mAvg|Promedio|Average|ממוצע
mSust|Sostenida|Sustained|מתמשכת
mDur|Duración|Duration|משך
mData|Datos usados|Data used|נפח שנוצל
mMin|Ping mínimo|Lowest ping|פינג מינימלי
mFailed|Peticiones sin respuesta|Unanswered requests|בקשות ללא מענה
mBloat|Aumento con la línea ocupada|Increase when busy|עלייה בעומס
notMeasured|No medido|Not measured|לא נמדד
lossTcp|{l} de {s} paquetes, contados por el servidor en tu conexión|{l} of {s} packets, counted by the server on your connection|{l} מתוך {s} חבילות, לפי ספירת השרת בחיבור שלך
lossTurn|{l} de {s} paquetes UDP mediante tu servidor TURN|{l} of {s} UDP packets via your TURN server|{l} מתוך {s} חבילות UDP דרך שרת TURN שלך
lossNa|Este servidor no informa de paquetes. Usa Cloudflare o configura un TURN en Servidores.|This server does not report packets. Use Cloudflare or set up a TURN server under Servers.|השרת אינו מדווח על חבילות. אפשר להשתמש ב-Cloudflare או להגדיר TURN במסך השרתים.
limited|El servidor limitó las peticiones durante la prueba, así que la cifra puede ser menor que la real. Espera unos minutos y repite.|The server limited requests during the test, so the figure may be lower than reality. Wait a few minutes and repeat.|השרת הגביל בקשות במהלך הבדיקה, ולכן ייתכן שהתוצאה נמוכה מהמציאות. כדאי להמתין מספר דקות ולנסות שוב.
eUnreach|El servidor no responde. Comprueba tu conexión o elige otro en Servidores.|The server is not responding. Check your connection or choose another under Servers.|השרת אינו מגיב. יש לבדוק את החיבור או לבחור שרת אחר.
eLimit|El servidor ha limitado las pruebas desde tu red. Espera unos minutos o elige otro servidor.|The server has limited tests from your network. Wait a few minutes or choose another server.|השרת הגביל בדיקות מהרשת שלך. יש להמתין או לבחור שרת אחר.
eFail|La prueba no pudo completarse: {e}|The test could not be completed: {e}|לא ניתן היה להשלים את הבדיקה: {e}
eOffline|No tienes conexión a Internet.|You are offline.|אין חיבור לאינטרנט.
liveChart|Velocidad en tiempo real|Live speed|מהירות בזמן אמת
liveEmpty|La gráfica se dibuja con cada medición. Pulsa START TEST.|The chart draws with every measurement. Press START TEST.|הגרף מצויר עם כל מדידה. לחיצה על START TEST מתחילה.
dataWarn|A plena velocidad, la prueba puede usar cientos de MB. Tenlo en cuenta con datos móviles.|At full speed the test may use hundreds of MB. Keep this in mind on mobile data.|במהירות מלאה הבדיקה עשויה לצרוך מאות מגה-בייט. כדאי לשים לב בחבילת גלישה.
server|Servidor|Server|שרת
gaugeL|Velocidad medida: {v}|Measured speed: {v}|מהירות נמדדת: {v}
connTitle|Tu conexión|Your connection|החיבור שלך
online|Conectado|Online|מחובר
offline|Sin conexión|Offline|מנותק
cPub|IP pública|Public IP|כתובת IP ציבורית
cLocal|IP local|Local IP|כתובת IP מקומית
cIsp|Proveedor (ISP)|Provider (ISP)|ספק (ISP)
cNet|Red|Network|רשת
cAdapter|Adaptador|Adapter|מתאם רשת
cProto|Protocolo|Protocol|פרוטוקול
hiddenBrowser|Oculta por el navegador|Hidden by the browser|מוסתרת על ידי הדפדפן
needCmd|Pégala en Wi-Fi|Paste it under Wi-Fi|אפשר להדביק במסך Wi-Fi
notAvail|No disponible|Not available|לא זמין
consentT|¿Consultar tu IP pública?|Look up your public IP?|לבדוק את כתובת ה-IP הציבורית?
consentB|Para mostrar tu IP, proveedor y país, tu navegador preguntará a ipwho.is (o ipinfo.io) y a ipify.org. Esos servicios verán tu IP, como cualquier web que visitas. Puedes cambiarlo en Ajustes.|To show your IP, provider and country, your browser will ask ipwho.is (or ipinfo.io) and ipify.org. Those services will see your IP, like any site you visit. You can change this in Settings.|כדי להציג IP, ספק ומדינה, הדפדפן יפנה אל ipwho.is (או ipinfo.io) ואל ipify.org. שירותים אלה יראו את כתובת ה-IP שלך, כמו כל אתר. אפשר לשנות בהגדרות.
consentY|Permitir|Allow|אישור
consentN|Ahora no|Not now|לא עכשיו
consentOff|Consulta de IP desactivada|IP lookup is off|בדיקת IP כבויה
consentAsk|Activar|Turn on|הפעלה
consentTest|Además, medir la velocidad envía datos de prueba aleatorios al servidor elegido.|Also, measuring speed sends random test data to the chosen server.|בנוסף, מדידת מהירות שולחת נתוני בדיקה אקראיים לשרת שנבחר.
srvTitle|Servidores de medición|Test servers|שרתי מדידה
srvIntro|Elige un servidor cercano para medir tu línea, o uno lejano para ver cómo llegas a otro país. Son servicios públicos de terceros: MAX PAGE no tiene servidor propio.|Choose a nearby server to measure your line, or a distant one to see how you reach another country. These are public third-party services: MAX PAGE has no server of its own.|שרת קרוב מודד את הקו; שרת רחוק מראה את החיבור למדינה אחרת. אלה שירותים ציבוריים של צד שלישי: ל-MAX PAGE אין שרת משלו.
srvName|Nombre|Name|שם
srvWhere|Ubicación|Location|מיקום
srvCheck|Comprobar todos|Check all|בדיקת כולם
srvBest|Elegir el más rápido|Pick the fastest|בחירת המהיר ביותר
srvUse|Usar|Use|שימוש
srvUsing|En uso|In use|בשימוש
srvOk|Disponible|Available|זמין
srvBad|No responde|Not responding|לא מגיב
srvUnk|Sin comprobar|Not checked|לא נבדק
srvAny|El centro de datos más cercano|Nearest data centre|מרכז הנתונים הקרוב
srvAdd|Añadir mi servidor|Add my server|הוספת שרת משלי
srvType|Tipo de servidor|Server type|סוג שרת
srvUrl|Dirección (URL)|Address (URL)|כתובת (URL)
srvUrlH|LibreSpeed: la carpeta que contiene garbage.php y empty.php. OpenSpeedTest: la raíz del servidor. Debe usar HTTPS y permitir CORS.|LibreSpeed: the folder with garbage.php and empty.php. OpenSpeedTest: the server root. It must use HTTPS and allow CORS.|LibreSpeed: התיקייה עם garbage.php ו-empty.php. OpenSpeedTest: שורש השרת. נדרשים HTTPS ו-CORS.
srvBadUrl|Escribe una URL https:// válida. Desde una página HTTPS el navegador bloquea servidores http://.|Enter a valid https:// URL. From an HTTPS page the browser blocks http:// servers.|יש להזין כתובת https:// תקינה. מדף HTTPS הדפדפן חוסם שרתי http://.
srvNameReq|Escribe un nombre.|Enter a name.|יש להזין שם.
srvDelQ|¿Eliminar este servidor?|Delete this server?|למחוק את השרת?
srvPicked|Servidor elegido: {n}|Server selected: {n}|נבחר שרת: {n}
turnTitle|Pérdida de paquetes UDP (avanzado)|UDP packet loss (advanced)|אובדן חבילות UDP (מתקדם)
turnIntro|Un navegador no puede enviar paquetes sueltos sin un servidor TURN. Si tienes uno, añádelo y la prueba enviará 500 paquetes reales. Las credenciales se guardan solo aquí y no se incluyen al exportar.|A browser cannot send raw packets without a TURN server. If you have one, add it and the test will send 500 real packets. Credentials stay here and are not included in exports.|דפדפן אינו יכול לשלוח חבילות בודדות ללא שרת TURN. אם יש לך שרת כזה, הבדיקה תשלח 500 חבילות אמיתיות. פרטי הגישה נשמרים כאן בלבד ואינם נכללים בייצוא.
turnUrl|Dirección TURN|TURN address|כתובת TURN
turnUser|Usuario|Username|שם משתמש
turnPass|Credencial|Credential|פרטי גישה
turnBad|La dirección debe empezar por turn: o turns:|The address must start with turn: or turns:|הכתובת חייבת להתחיל ב-turn: או turns:
turnTest|Medir pérdida ahora|Measure loss now|מדידת אובדן כעת
turnFail|No se pudo usar el servidor TURN. Revisa la dirección y las credenciales.|Could not use the TURN server. Check the address and credentials.|לא ניתן להשתמש בשרת TURN. יש לבדוק כתובת ופרטי גישה.
wifiTitle|Analizador Wi-Fi|Wi-Fi analyzer|מנתח Wi-Fi
wifiIntro|Por seguridad, ningún navegador deja que una web vea tu red Wi-Fi. Windows sí la conoce: ejecuta un comando, pega el resultado y lo analizamos aquí mismo.|For security, no browser lets a website see your Wi-Fi network. Windows does know it: run a command, paste the result and we analyse it right here.|מטעמי אבטחה, אף דפדפן אינו מאפשר לאתר לראות את רשת ה-Wi-Fi. מערכת Windows כן מכירה אותה: מריצים פקודה, מדביקים את התוצאה והניתוח נעשה כאן.
wifiBrowser|Lo que ve el navegador|What the browser can see|מה שהדפדפן רואה
wifiNoApi|Este navegador no ofrece ni el tipo de conexión. Chrome y Edge muestran una estimación.|This browser does not even expose the connection type. Chrome and Edge show an estimate.|הדפדפן אינו חושף אפילו את סוג החיבור. Chrome ו-Edge מציגים הערכה.
wType|Tipo de conexión|Connection type|סוג חיבור
wEff|Calidad estimada|Estimated quality|איכות משוערת
wDown|Descarga estimada por el navegador|Browser-estimated download|הורדה לפי הערכת הדפדפן
wRtt|Latencia estimada|Estimated latency|השהיה משוערת
wSave|Ahorro de datos|Data saver|חיסכון בנתונים
wOn|Activado|On|פועל
wOff|Desactivado|Off|כבוי
wifiPaste|Datos de Windows|Windows data|נתוני Windows
wifiStep1|Abre el menú Inicio, escribe cmd y pulsa Intro.|Open the Start menu, type cmd and press Enter.|פותחים את תפריט התחל, מקלידים cmd ולוחצים Enter.
wifiStep2|Copia uno de estos comandos, pégalo y pulsa Intro.|Copy one of these commands, paste it and press Enter.|מעתיקים אחת מהפקודות, מדביקים ולוחצים Enter.
wifiStep3|Selecciona el resultado, cópialo y pégalo abajo.|Select the output, copy it and paste it below.|מסמנים את הפלט, מעתיקים ומדביקים למטה.
cmdIf|Tu red: señal, canal, velocidad y seguridad|Your network: signal, channel, speed and security|הרשת שלך: עוצמה, ערוץ, מהירות ואבטחה
cmdNet|Redes cercanas: saturación de canales|Nearby networks: channel congestion|רשתות סמוכות: עומס בערוצים
cmdIp|Adaptador, IP local, puerta de enlace y DNS|Adapter, local IP, gateway and DNS|מתאם, IP מקומי, שער ברירת מחדל ו-DNS
copy|Copiar|Copy|העתקה
copied|Copiado|Copied|הועתק
copyFail|No se pudo copiar. Selecciona el texto y cópialo a mano.|Could not copy. Select the text and copy it manually.|ההעתקה נכשלה. אפשר לסמן ולהעתיק ידנית.
pasteHere|Pega aquí el resultado|Paste the output here|להדביק כאן את הפלט
analyze|Analizar|Analyse|ניתוח
pasteBad|No reconocemos ese texto. Pega el resultado completo de uno de los comandos.|We do not recognise that text. Paste the full output of one of the commands.|הטקסט אינו מזוהה. יש להדביק את הפלט המלא של אחת הפקודות.
pasteLocal|El texto se analiza en tu navegador y no se envía.|The text is analysed in your browser and not sent.|הטקסט מנותח בדפדפן ואינו נשלח.
wSsid|Red (SSID)|Network (SSID)|רשת (SSID)
wBssid|BSSID|BSSID|BSSID
wFreq|Frecuencia|Frequency|תדר
wChan|Canal|Channel|ערוץ
wBand|Banda|Band|תחום
wSignal|Señal|Signal|עוצמת אות
wRx|Enlace de bajada|Receive rate|קצב קליטה
wTx|Enlace de subida|Transmit rate|קצב שידור
wSec|Seguridad|Security|אבטחה
wRadio|Estándar|Standard|תקן
wNets|Redes cercanas|Nearby networks|רשתות סמוכות
wChanChart|Redes por canal|Networks per channel|רשתות לפי ערוץ
wBestCh|En 2,4 GHz, el canal con menos interferencia ahora es el {c}.|On 2.4 GHz, the channel with least interference right now is {c}.|בתחום 2.4GHz הערוץ עם הכי פחות הפרעות כרגע הוא {c}.
wTipWeak|La señal es débil. Acércate al router o prueba un punto de acceso adicional.|The signal is weak. Move closer to the router or try an extra access point.|האות חלש. כדאי להתקרב לנתב או להוסיף נקודת גישה.
wTip24|Estás en 2,4 GHz. Si tu router tiene 5 o 6 GHz, cambia de red para ganar velocidad.|You are on 2.4 GHz. If your router has 5 or 6 GHz, switch for more speed.|החיבור ב-2.4GHz. אם הנתב תומך ב-5 או 6GHz, מעבר ישפר את המהירות.
wTipOpen|La red no está bien protegida. Usa WPA2 o WPA3.|The network is not well protected. Use WPA2 or WPA3.|הרשת אינה מאובטחת היטב. מומלץ WPA2 או WPA3.
wTipOk|La señal y la seguridad son buenas.|Signal and security look good.|האות והאבטחה תקינים.
wAgent|Lo que haría falta para verlo sin copiar y pegar|What it would take to see this without pasting|מה נדרש כדי לראות זאת ללא הדבקה
wAgentT|Un pequeño programa instalado en tu PC (agente local) que lea el Wi-Fi y lo ofrezca a esta página. No lo incluimos para que no tengas que instalar nada.|A small program installed on your PC (local agent) that reads the Wi-Fi and offers it to this page. We do not include one, so you do not need to install anything.|תוכנה קטנה במחשב (סוכן מקומי) שקוראת את נתוני ה-Wi-Fi ומעבירה לדף. היא אינה כלולה, כדי שלא יידרש להתקין דבר.
monTitle|Monitor de red|Network monitor|ניטור רשת
monIntro|Toma una muestra pequeña cada cierto tiempo para ver si tu conexión se mantiene estable.|Takes a small sample at intervals to see whether your connection stays stable.|לוקח דגימה קטנה במרווחים קבועים כדי לבדוק אם החיבור יציב.
monLimit|Una web solo ve su propio tráfico. No puede medir lo que consumen otros programas ni el total del PC. Las muestras son breves, así que indican tendencia y no velocidad máxima.|A website only sees its own traffic. It cannot measure other programs or the whole PC. Samples are short, so they show the trend and not your top speed.|אתר רואה רק את התעבורה של עצמו. הוא אינו יכול למדוד תוכנות אחרות או את כלל המחשב. הדגימות קצרות ומראות מגמה, לא מהירות מרבית.
monStart|Iniciar monitor|Start monitor|הפעלת ניטור
monStop|Detener monitor|Stop monitor|עצירת ניטור
monEvery|Cada|Every|כל
monSize|Tamaño de muestra|Sample size|גודל דגימה
monUp|Medir también la subida|Also measure upload|למדוד גם העלאה
monHour|Consumo aproximado: {d} por hora|Approximate use: {d} per hour|צריכה משוערת: {d} לשעה
monTotal|Tráfico de este monitor|Traffic from this monitor|תעבורת הניטור
monPage|Tráfico de esta página|Traffic from this page|תעבורת הדף
monSamples|Muestras|Samples|דגימות
monFails|Fallos|Failures|כשלים
monHist|Sesiones guardadas|Saved sessions|מדידות שנשמרו
monNone|Cuando detengas el monitor, la sesión aparecerá aquí para comparar.|When you stop the monitor, the session appears here for comparison.|לאחר עצירת הניטור המדידה תופיע כאן להשוואה.
monInterval|Consumo por intervalo|Use per interval|צריכה לפי מרווח
monSpeed|Velocidad de las muestras|Sample speed|מהירות הדגימות
monLat|Latencia|Latency|השהיה
monHidden|Mantén la pestaña visible: en segundo plano el navegador ralentiza las muestras.|Keep the tab visible: browsers slow down samples in the background.|יש להשאיר את הלשונית פתוחה: ברקע הדפדפן מאט את הדגימות.
seconds|{n} s|{n} s|{n} שנ'
minutes|{n} min|{n} min|{n} דק'
dnsTitle|Herramientas DNS|DNS tools|כלי DNS
dnsIntro|Consultas reales mediante DNS sobre HTTPS. El tiempo incluye el cifrado, así que suele ser algo mayor que el DNS normal de tu sistema.|Real queries over DNS-over-HTTPS. Times include encryption, so they are usually a little higher than your system's plain DNS.|שאילתות אמיתיות דרך DNS over HTTPS. הזמן כולל הצפנה ולכן מעט גבוה מ-DNS רגיל.
dLookup|Consultar un dominio|Look up a domain|בדיקת דומיין
dDomain|Dominio o IP|Domain or IP|דומיין או IP
dType|Registro|Record|רשומה
dGo|Consultar|Look up|בדיקה
dBad|Escribe un dominio válido, por ejemplo gov.il|Enter a valid domain, for example gov.il|יש להזין דומיין תקין, למשל gov.il
dNone|No hay registros {t} para {n}.|There are no {t} records for {n}.|אין רשומות {t} עבור {n}.
dValue|Valor|Value|ערך
dTime|Respuesta|Response|זמן תגובה
dTtl|Caduca en|Expires in|תוקף
dSigned|Firma DNSSEC válida|Valid DNSSEC signature|חתימת DNSSEC תקינה
dSame|Los servidores consultados dan la misma respuesta.|The servers queried give the same answer.|השרתים שנבדקו החזירו אותה תשובה.
dDiffer|Los servidores dan respuestas distintas. Es normal en webs con varios centros de datos.|The servers give different answers. This is normal for sites with several data centres.|השרתים החזירו תשובות שונות. זה תקין באתרים עם כמה מרכזי נתונים.
dBench|Comparar servidores DNS|Compare DNS servers|השוואת שרתי DNS
dBenchH|Repite consultas a dominios conocidos (en caché) y a nombres nuevos (sin caché).|Repeats queries for well-known domains (cached) and brand-new names (uncached).|חוזר על שאילתות לדומיינים מוכרים (במטמון) ולשמות חדשים (ללא מטמון).
dRun|Iniciar comparación|Start comparison|התחלת השוואה
dRounds|Rondas|Rounds|סבבים
dCached|En caché|Cached|במטמון
dUncached|Sin caché|Uncached|ללא מטמון
dMinC|Mínimo|Lowest|מינימום
dFails|Fallos|Failures|כשלים
dWinner|{n} ha sido el más rápido en esta prueba.|{n} was fastest in this test.|{n} היה המהיר ביותר בבדיקה זו.
dBlocked|No responde o bloquea CORS|Not responding or blocks CORS|אינו מגיב או חוסם CORS
dCustom|DNS personalizado (URL DoH)|Custom DNS (DoH URL)|DNS מותאם (כתובת DoH)
dCustomH|Debe ser una dirección https:// compatible con DNS sobre HTTPS y permitir CORS. Una IP como 1.1.1.1 no basta.|It must be an https:// DNS-over-HTTPS address that allows CORS. An IP such as 1.1.1.1 is not enough.|נדרשת כתובת https:// התומכת ב-DNS over HTTPS וב-CORS. כתובת IP כמו 1.1.1.1 אינה מספיקה.
dProp|Propagación en el mundo|Worldwide propagation|הפצה בעולם
dPropH|Pregunta desde sondas de Globalping en 12 países. El dominio se envía a ese servicio y el resultado puede ser público.|Asks from Globalping probes in 12 countries. The domain is sent to that service and the result may be public.|שאילתה מתחנות Globalping ב-12 מדינות. הדומיין נשלח לשירות והתוצאה עשויה להיות ציבורית.
dPropGo|Comprobar propagación|Check propagation|בדיקת הפצה
dPropN|{n} de {m} sondas dan la misma respuesta.|{n} of {m} probes give the same answer.|{n} מתוך {m} תחנות החזירו אותה תשובה.
country|País|Country|מדינה
dLeak|Prueba de fuga DNS|DNS leak test|בדיקת דליפת DNS
dLeakH|Descubre qué servidores DNS usa de verdad tu sistema. Consulta el servicio ip-api.com.|Finds which DNS servers your system really uses. It queries ip-api.com.|מגלה באילו שרתי DNS המערכת משתמשת בפועל. פונה לשירות ip-api.com.
dLeakGo|Detectar mis DNS|Detect my DNS|זיהוי שרתי ה-DNS
dLeakT|Si usas una VPN y aquí aparece tu proveedor de siempre, tus consultas salen fuera de la VPN.|If you use a VPN and your usual provider appears here, your queries leave outside the VPN.|אם פועלת VPN ומופיע כאן הספק הרגיל, השאילתות יוצאות מחוץ ל-VPN.
dLeakNone|No se detectó ningún servidor. Un bloqueador puede estar impidiendo la prueba.|No server was detected. A blocker may be preventing the test.|לא זוהה שרת. ייתכן שחוסם תוכן מונע את הבדיקה.
dLimits|Límites de las pruebas DNS|DNS test limits|מגבלות בדיקות ה-DNS
dLimitsT|Una web no puede usar el DNS de tu sistema directamente ni consultar una IP por el puerto 53. Solo funcionan los servidores que ofrecen DoH y aceptan peticiones de otras webs (CORS).|A website cannot use your system's DNS directly or query an IP on port 53. Only servers offering DoH and accepting requests from other sites (CORS) work.|אתר אינו יכול להשתמש ישירות ב-DNS של המערכת או לפנות ל-IP בפורט 53. פועלים רק שרתים שמציעים DoH ומאפשרים CORS.
running|Midiendo…|Measuring…|מודד…
diagTitle|Diagnóstico de red|Network diagnostics|אבחון רשת
diagIntro|Una revisión completa en unos segundos. Cada resultado dice de dónde sale.|A full check in a few seconds. Every result says where it comes from.|בדיקה מלאה בתוך שניות. לכל תוצאה מצוין המקור.
diagRun|Iniciar diagnóstico|Run diagnostics|הפעלת אבחון
diagCopy|Copiar informe|Copy report|העתקת הדוח
sOk|Correcto|OK|תקין
sWarn|Advertencia|Warning|אזהרה
sErr|Error|Error|שגיאה
sNa|No disponible|Not available|לא זמין
kConn|Conectividad|Connectivity|קישוריות
kPing|Ping (HTTP)|Ping (HTTP)|פינג (HTTP)
kLoss|Pérdida de paquetes|Packet loss|אובדן חבילות
kDns|DNS|DNS|DNS
kV4|IPv4|IPv4|IPv4
kV6|IPv6|IPv6|IPv6
kTcp|Conexión TCP/TLS (443)|TCP/TLS connection (443)|חיבור TCP/TLS (443)
kMtu|MTU|MTU|MTU
kGw|Puerta de enlace|Gateway|שער ברירת מחדל
kAd|Adaptador|Adapter|מתאם רשת
rConn|{n} de {m} sitios responden|{n} of {m} sites respond|{n} מתוך {m} אתרים מגיבים
rTcp|{n} de {m} conexiones completadas, {t} de media|{n} of {m} connections completed, {t} on average|הושלמו {n} מתוך {m} חיבורים, ממוצע {t}
rDns|{n} resuelve en {t}|{n} resolves in {t}|{n} עונה תוך {t}
rV6no|Tu red no usa IPv6. No es un fallo: casi todo funciona con IPv4.|Your network does not use IPv6. This is not a fault: almost everything works over IPv4.|הרשת אינה משתמשת ב-IPv6. זו אינה תקלה: כמעט הכול פועל ב-IPv4.
rConsent|Activa la consulta de IP para comprobarlo.|Turn on IP lookup to check this.|יש להפעיל בדיקת IP כדי לבדוק.
rMtu|El navegador no puede medirlo. En Windows: ping -f -l 1472 1.1.1.1 (si responde, tu MTU es 1500).|The browser cannot measure it. On Windows: ping -f -l 1472 1.1.1.1 (if it replies, your MTU is 1500).|הדפדפן אינו יכול למדוד. ב-Windows: ping -f -l 1472 1.1.1.1 (אם יש תשובה, ה-MTU הוא 1500).
rGw|El navegador no puede verla. Pega ipconfig /all en Wi-Fi.|The browser cannot see it. Paste ipconfig /all under Wi-Fi.|הדפדפן אינו רואה זאת. אפשר להדביק ipconfig /all במסך Wi-Fi.
rPasted|{v}, según lo que pegaste de Windows|{v}, from the Windows output you pasted|{v}, לפי הפלט שהודבק מ-Windows
rLossNa|Haz una prueba con Cloudflare para medirla.|Run a test with Cloudflare to measure it.|יש להריץ בדיקה עם Cloudflare כדי למדוד.
rLoss|{p} según {s} paquetes|{p} over {s} packets|{p} מתוך {s} חבילות
remTitle|Pruebas desde sondas remotas|Tests from remote probes|בדיקות מתחנות מרוחקות
remIntro|Un navegador no puede hacer ping ICMP ni traceroute. Globalping los ejecuta desde un ordenador real del país que elijas. El recorrido empieza en esa sonda, no en tu casa.|A browser cannot run ICMP ping or traceroute. Globalping runs them from a real machine in the country you choose. The path starts at that probe, not at your home.|דפדפן אינו יכול להריץ ICMP ping או traceroute. Globalping מריץ אותם ממחשב אמיתי במדינה שנבחרה. המסלול מתחיל בתחנה ולא בבית שלך.
remPriv|El destino se envía a Globalping y los resultados pueden ser públicos. No uses nombres internos.|The target is sent to Globalping and results may be public. Do not use internal names.|היעד נשלח ל-Globalping והתוצאות עשויות להיות ציבוריות. אין להשתמש בשמות פנימיים.
remTool|Herramienta|Tool|כלי
remFrom|Desde|From|ממדינה
remTarget|Destino|Target|יעד
remPort|Puerto|Port|פורט
remMine|Usar mi IP|Use my IP|שימוש ב-IP שלי
remGo|Ejecutar|Run|הפעלה
remBad|Escribe un dominio o una IP pública.|Enter a domain or a public IP.|יש להזין דומיין או IP ציבורי.
remPortBad|El puerto debe estar entre 1 y 65535.|The port must be between 1 and 65535.|הפורט חייב להיות בין 1 ל-65535.
rem429|Has llegado al límite gratuito de Globalping. Prueba dentro de una hora.|You have reached Globalping's free limit. Try again in an hour.|הגעת למגבלה החינמית של Globalping. אפשר לנסות שוב בעוד שעה.
remFail|La sonda no pudo completar la prueba: {e}|The probe could not complete the test: {e}|התחנה לא השלימה את הבדיקה: {e}
remSilent|El destino no respondió a esta prueba. Muchos sitios bloquean el ping aunque funcionen bien.|The target did not answer this test. Many sites block ping even when they work fine.|היעד לא הגיב לבדיקה זו. אתרים רבים חוסמים פינג גם כשהם פועלים כרגיל.
remProbe|Sonda en {c} ({n})|Probe in {c} ({n})|תחנה ב-{c} ({n})
tPing|Ping ICMP|ICMP ping|פינג ICMP
tTcp|Ping TCP a un puerto|TCP ping to a port|פינג TCP לפורט
tTrace|Traceroute|Traceroute|Traceroute
tMtr|MTR (pérdida por salto)|MTR (loss per hop)|MTR (אובדן לכל קפיצה)
hop|Salto|Hop|קפיצה
host|Equipo|Host|מארח
ipTitle|IP y seguridad|IP & security|IP ואבטחה
ipIntro|Lo que cualquier web puede saber de tu conexión.|What any website can learn about your connection.|מה שכל אתר יכול לדעת על החיבור שלך.
ipRefresh|Actualizar|Refresh|רענון
ipCountry|País|Country|מדינה
ipRegion|Región aproximada|Approximate region|אזור משוער
ipRegionH|La ubicación por IP puede fallar por muchos kilómetros.|IP location can be off by many kilometres.|מיקום לפי IP עלול לסטות בקילומטרים רבים.
ipAsn|Red (ASN)|Network (ASN)|רשת (ASN)
ipSrc|Fuente|Source|מקור
ipFail|No se pudo consultar tu IP. Un bloqueador de anuncios puede impedirlo.|Your IP could not be looked up. An ad blocker may be preventing it.|לא ניתן לבדוק את ה-IP. ייתכן שחוסם פרסומות מונע זאת.
noV6|Sin IPv6|No IPv6|אין IPv6
noV4|Sin IPv4|No IPv4|אין IPv4
vpnTitle|Indicios de VPN o proxy|Signs of a VPN or proxy|סימנים ל-VPN או פרוקסי
vpnNone|No vemos indicios de VPN o proxy.|We see no signs of a VPN or proxy.|לא נמצאו סימנים ל-VPN או פרוקסי.
vpnSome|{n} indicio(s) de VPN o proxy|{n} sign(s) of a VPN or proxy|{n} סימנים ל-VPN או פרוקסי
vpnH|Es orientativo. Una red de empresa o un viaje pueden dar los mismos indicios.|This is indicative. A company network or travelling can give the same signs.|זו אינדיקציה בלבד. רשת ארגונית או נסיעה עשויות להיראות אותו הדבר.
vTz|La zona horaria de tu equipo no coincide con la de tu IP|Your device time zone does not match your IP|אזור הזמן במכשיר אינו תואם ל-IP
vHost|Tu IP pertenece a un centro de datos o servicio en la nube|Your IP belongs to a data centre or cloud service|ה-IP שייך למרכז נתונים או לשירות ענן
vRtc|WebRTC muestra otra IP pública distinta|WebRTC shows a different public IP|WebRTC מציג IP ציבורי אחר
rtcTitle|Prueba de fuga WebRTC|WebRTC leak test|בדיקת דליפת WebRTC
rtcRun|Comprobar WebRTC|Check WebRTC|בדיקת WebRTC
rtcH|Usa el servidor STUN de Cloudflare para ver qué direcciones revela tu navegador.|Uses Cloudflare's STUN server to see which addresses your browser reveals.|משתמש בשרת STUN של Cloudflare כדי לראות אילו כתובות הדפדפן חושף.
rtcSafe|WebRTC no revela ninguna dirección diferente.|WebRTC reveals no different address.|WebRTC אינו חושף כתובת שונה.
rtcLeak|WebRTC revela una IP pública distinta a la que ven las webs. Si usas VPN, puede ser tu IP real.|WebRTC reveals a public IP different from the one websites see. If you use a VPN, it may be your real IP.|WebRTC חושף IP ציבורי שונה מזה שאתרים רואים. אם פועלת VPN, ייתכן שזה ה-IP האמיתי.
rtcPriv|WebRTC muestra tu IP local a las webs.|WebRTC shows your local IP to websites.|WebRTC חושף את ה-IP המקומי לאתרים.
rtcNone|Tu navegador no revela direcciones por WebRTC.|Your browser reveals no addresses via WebRTC.|הדפדפן אינו חושף כתובות דרך WebRTC.
rtcUnsup|Este navegador no tiene WebRTC, así que no hay riesgo de fuga.|This browser has no WebRTC, so there is no leak risk.|בדפדפן זה אין WebRTC ולכן אין סכנת דליפה.
rtcMdns|Dirección local oculta (mDNS)|Hidden local address (mDNS)|כתובת מקומית מוסתרת (mDNS)
rtcHost|Local|Local|מקומית
rtcSrflx|Pública|Public|ציבורית
repTitle|Reputación de tu IP|Your IP's reputation|מוניטין ה-IP
repH|Opcional. Envía tu IP a StopForumSpam y Blackbox, que la comparan con listas de abuso, proxies y centros de datos. Con una clave gratuita de ipapi.is verás más detalle.|Optional. Sends your IP to StopForumSpam and Blackbox, which compare it with abuse, proxy and data-centre lists. A free ipapi.is key shows more detail.|לא חובה. שולח את ה-IP אל StopForumSpam ו-Blackbox להשוואה לרשימות שימוש לרעה, פרוקסי ומרכזי נתונים. מפתח חינמי של ipapi.is מוסיף פירוט.
repKey|Clave de ipapi.is (opcional)|ipapi.is key (optional)|מפתח ipapi.is (לא חובה)
repKeyBad|ipapi.is no aceptó la clave o no respondió.|ipapi.is rejected the key or did not respond.|ipapi.is דחה את המפתח או לא הגיב.
repSpam|Aparece {n} veces en informes de spam|Appears {n} times in spam reports|מופיע {n} פעמים בדיווחי ספאם
repNoSpam|Sin informes de spam|No spam reports|אין דיווחי ספאם
repGo|Consultar reputación|Check reputation|בדיקת מוניטין
repProxy|Marcada como proxy, VPN o centro de datos|Listed as proxy, VPN or data centre|מסומן כפרוקסי, VPN או מרכז נתונים
repClean|No aparece como proxy|Not listed as a proxy|אינו מסומן כפרוקסי
repFail|No se pudo consultar la reputación: {e}|Reputation could not be checked: {e}|בדיקת המוניטין נכשלה: {e}
dnsSeen|DNS detectados|Detected DNS|שרתי DNS שזוהו
yes|Sí|Yes|כן
no|No|No|לא
useTitle|Juegos, streaming y videollamadas|Gaming, streaming and video calls|משחקים, סטרימינג ושיחות וידאו
useIntro|Qué puedes hacer con tu conexión, según tu última prueba real.|What your connection can handle, based on your latest real test.|מה החיבור שלך מאפשר, לפי הבדיקה האחרונה.
useNone|Haz primero una prueba para ver tu puntuación.|Run a test first to see your score.|יש להריץ בדיקה כדי לראות את הציון.
useGo|Hacer prueba|Run test|להרצת בדיקה
useFrom|Prueba del {d} con {s}|Test from {d} with {s}|בדיקה מ-{d} עם {s}
gameTest|Prueba para juegos|Gaming test|בדיקה למשחקים
gameQuick|Prueba para juegos: 100 pings y carga corta|Gaming test: 100 pings and a short load|בדיקת משחקים: 100 פינגים ועומס קצר
gameScoreT|Puntuación para juegos|Gaming score|ציון למשחקים
gA|Excelente|Excellent|מצוין
gB|Muy bueno|Very good|טוב מאוד
gC|Bueno|Good|טוב
gD|Regular|Fair|בינוני
gE|Malo|Poor|חלש
scoreHow|Cómo se calcula|How it is calculated|כך זה מחושב
scoreHowT|Cada medida recibe de 0 a 100 puntos entre su valor ideal y su valor peor, y se multiplica por su peso. Si algo no se pudo medir, se excluye y su peso se reparte. 90 o más es excelente, 75 muy bueno, 60 bueno, 40 regular. Son criterios de esta herramienta, no un estándar oficial. El ping es hasta el servidor de prueba, no hasta tu juego.|Each measure gets 0 to 100 points between its ideal and worst value, multiplied by its weight. Anything not measured is excluded and its weight shared out. 90 or more is excellent, 75 very good, 60 good, 40 fair. These are this tool's criteria, not an official standard. Ping is to the test server, not to your game.|כל מדד מקבל 0 עד 100 נקודות בין הערך האידיאלי לגרוע ומוכפל במשקל. מה שלא נמדד אינו נכלל ומשקלו מתחלק. 90 ומעלה מצוין, 75 טוב מאוד, 60 טוב, 40 בינוני. אלה קריטריונים של הכלי ולא תקן רשמי. הפינג הוא לשרת הבדיקה ולא למשחק.
weight|Peso|Weight|משקל
ideal|Ideal|Ideal|אידיאלי
worst|0 puntos|0 points|0 נקודות
pts|Puntos|Points|נקודות
gaming|Gaming|Gaming|משחקים
streaming|Streaming|Streaming|סטרימינג
calls|Videollamadas|Video calls|שיחות וידאו
downloads|Descargas|Downloads|הורדות
pGameCasual|Juego casual|Casual play|משחק רגיל
pGameComp|Competitivo|Competitive|תחרותי
pGameCloud|Juego en la nube|Cloud gaming|משחק בענן
pHD|Ver en Full HD|Watch in Full HD|צפייה ב-Full HD
p4K|Ver en 4K|Watch in 4K|צפייה ב-4K
pLive|Emitir en directo a 1080p|Live-stream at 1080p|שידור חי ב-1080p
pCall1|Videollamada en HD|HD video call|שיחת וידאו HD
pCallG|Reunión con varias personas|Group meeting|פגישה קבוצתית
pDl|Uso familiar|Family use|שימוש משפחתי
pDlBig|Archivos y juegos grandes|Large files and games|קבצים ומשחקים גדולים
pCloud|Subir copias a la nube|Upload backups to the cloud|גיבוי לענן
stOk|Va bien|Works well|מתאים
stWarn|Justo|Borderline|גבולי
stBad|No llega|Falls short|לא מספיק
reqs|Necesita|Needs|נדרש
dlTime|Descargar {g} GB tardaría unos {t}|Downloading {g} GB would take about {t}|הורדת {g}GB תימשך כ-{t}
tips|Recomendaciones|Recommendations|המלצות
aBloat|La latencia sube mucho cuando la línea está ocupada. Activa SQM o QoS en el router, o evita descargas mientras juegas o llamas.|Latency rises sharply when the line is busy. Turn on SQM or QoS in the router, or avoid downloads while gaming or calling.|ההשהיה עולה מאוד בעומס. מומלץ להפעיל SQM או QoS בנתב, או להימנע מהורדות בזמן משחק או שיחה.
aJitter|El ping varía mucho. Prueba con cable de red o acércate al router.|Ping varies a lot. Try a network cable or move closer to the router.|הפינג משתנה מאוד. כדאי לנסות כבל רשת או להתקרב לנתב.
aLoss|Se pierden paquetes. Revisa cables y Wi-Fi; si sigue ocurriendo con cable, avisa a tu proveedor.|Packets are being lost. Check cables and Wi-Fi; if it continues on a cable, contact your provider.|יש אובדן חבילות. כדאי לבדוק כבלים ו-Wi-Fi; אם זה נמשך גם בכבל, לפנות לספק.
aPing|El ping es alto. Elige servidores de juego cercanos y desactiva la VPN para comparar.|Ping is high. Choose nearby game servers and turn off any VPN to compare.|הפינג גבוה. כדאי לבחור שרתי משחק קרובים ולכבות VPN להשוואה.
aUp|La subida es baja: las videollamadas y las copias en la nube pueden ir lentas.|Upload is low: video calls and cloud backups may be slow.|ההעלאה נמוכה: שיחות וידאו וגיבויים עלולים להיות איטיים.
aDown|La descarga es baja para varias personas a la vez.|Download is low for several people at once.|ההורדה נמוכה לכמה משתמשים במקביל.
aStable|La velocidad cambia mucho durante la prueba. Repítela con cable para saber si es el Wi-Fi.|Speed changes a lot during the test. Repeat on a cable to see whether Wi-Fi is the cause.|המהירות משתנה מאוד במהלך הבדיקה. כדאי לחזור עם כבל כדי לבדוק אם זה ה-Wi-Fi.
aGood|No vemos nada que corregir. Tu conexión responde bien.|Nothing needs fixing. Your connection responds well.|אין מה לתקן. החיבור מגיב היטב.
histTitle|Historial de pruebas|Test history|היסטוריית בדיקות
histIntro|Marca dos pruebas para compararlas.|Tick two tests to compare them.|סימון שתי בדיקות מציג השוואה.
histNone|Aún no hay pruebas guardadas en este periodo.|No tests saved in this period yet.|אין עדיין בדיקות שמורות בתקופה זו.
hDay|Hoy|Today|היום
hWeek|7 días|7 days|7 ימים
hMonth|30 días|30 days|30 ימים
hAll|Todo|All|הכול
hSpeed|Velocidad|Speed|מהירות
hLat|Latencia|Latency|השהיה
hCompare|Comparación|Comparison|השוואה
hDelQ|¿Eliminar esta prueba?|Delete this test?|למחוק את הבדיקה?
hSelect|Comparar la prueba del {d}|Compare test from {d}|השוואת הבדיקה מ-{d}
hAvgN|Promedio de {n} pruebas|Average of {n} tests|ממוצע של {n} בדיקות
exported|{f} descargado|{f} downloaded|{f} הורד
pdfItem|Medida|Measure|מדד
pdfValue|Valor|Value|ערך
pdfTitle|Informe de conexión|Connection report|דוח חיבור
setTitle|Ajustes|Settings|הגדרות
setLang|Idioma de la aplicación|App language|שפת היישום
setUnits|Unidades de velocidad|Speed units|יחידות מהירות
setDur|Duración de cada fase|Duration of each phase|משך כל שלב
setStreams|Conexiones simultáneas|Simultaneous connections|חיבורים מקבילים
setStreamsH|Más conexiones llenan mejor las líneas rápidas. 4 va bien para casi todos.|More connections fill fast lines better. 4 suits almost everyone.|יותר חיבורים ממלאים טוב יותר קווים מהירים. 4 מתאים כמעט לכולם.
setServer|Servidor predeterminado|Default server|שרת ברירת מחדל
setEvery|Intervalo del monitor|Monitor interval|מרווח הניטור
setKeep|Conservar historial|Keep history|שמירת היסטוריה
setKeepAll|Siempre|Always|תמיד
setKeepD|{n} días|{n} days|{n} ימים
setKeepNo|No guardar pruebas|Do not save tests|לא לשמור בדיקות
setIp|Consultar mi IP pública automáticamente|Look up my public IP automatically|בדיקת IP ציבורי אוטומטית
setTest|Prueba|Test|בדיקה
setPriv|Privacidad y datos|Privacy and data|פרטיות ונתונים
setExp|Exportar configuración e historial|Export settings and history|ייצוא הגדרות והיסטוריה
setImp|Importar|Import|ייבוא
setImpQ|Se reemplazarán los ajustes y el historial actuales. Antes guardaremos una copia.|Current settings and history will be replaced. A copy is saved first.|ההגדרות וההיסטוריה יוחלפו. לפני כן יישמר עותק.
setImpOk|Datos importados|Data imported|הנתונים יובאו
setImpBad|Ese archivo no es una copia de MAX SPEED TEST.|That file is not a MAX SPEED TEST backup.|הקובץ אינו גיבוי של MAX SPEED TEST.
setBk|Copias automáticas|Automatic copies|עותקים אוטומטיים
setBkH|Se guarda una copia al día en este navegador (las 5 últimas). Si borras los datos del navegador, también se borran.|One copy a day is kept in this browser (the last 5). Clearing browser data deletes them too.|עותק יומי נשמר בדפדפן (5 האחרונים). ניקוי נתוני הדפדפן מוחק גם אותם.
setBkNone|Aún no hay copias.|No copies yet.|אין עדיין עותקים.
restore|Restaurar|Restore|שחזור
wipe|Borrar todos los datos|Delete all data|מחיקת כל הנתונים
wipeQ|Se borrarán el historial, los ajustes y las copias de este navegador. No se puede deshacer.|History, settings and copies in this browser will be deleted. This cannot be undone.|ההיסטוריה, ההגדרות והעותקים בדפדפן יימחקו. לא ניתן לבטל.
fileMode|Has abierto el archivo directamente. La prueba funciona, pero exportar PDF necesita la versión publicada en la web.|You opened the file directly. The test works, but PDF export needs the published web version.|הקובץ נפתח ישירות. הבדיקה פועלת, אך ייצוא PDF דורש את הגרסה המפורסמת.
how|Cómo medimos|How we measure|כך אנחנו מודדים
howT|Ping: tiempo hasta el primer byte de una petición mínima, descontando lo que tarda el servidor; mediana de todas las muestras. Jitter: diferencia media entre pings seguidos. Descarga y subida: bytes reales de varias conexiones a la vez, sin contar los dos primeros segundos. Máxima: percentil 98 de ventanas de 0,8 s. Sostenida: mediana de la segunda mitad. Latencia bajo carga: ping mientras la línea está llena.|Ping: time to first byte of a minimal request, minus server time; median of all samples. Jitter: mean difference between consecutive pings. Download and upload: real bytes over several connections, excluding the first two seconds. Peak: 98th percentile of 0.8 s windows. Sustained: median of the second half. Loaded latency: ping while the line is full.|פינג: זמן עד הבייט הראשון בבקשה מינימלית, בניכוי זמן השרת; חציון כל הדגימות. ריצוד: הפרש ממוצע בין פינגים עוקבים. הורדה והעלאה: בייטים אמיתיים בכמה חיבורים, ללא שתי השניות הראשונות. שיא: אחוזון 98 של חלונות 0.8 שנ'. מתמשכת: חציון המחצית השנייה. השהיה בעומס: פינג כשהקו מלא.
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
