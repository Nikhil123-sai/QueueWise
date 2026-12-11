import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../api";
import {
  useActions,
  useData,
  download,
  Form,
  Panel,
  Load,
  Tabs,
  today,
  stamp,
  rupees,
} from "./common";
import toast from "react-hot-toast";

const words = `Main branch|ప్రధాన శాఖ|मुख्य शाखा
Civil Registration|పౌర నమోదు|नागरिक पंजीकरण
Transport & Mobility|రవాణా|परिवहन
Revenue & Municipal Tax|రెవెన్యూ మరియు పురపాలక పన్ను|राजस्व और नगर कर
Public Health|ప్రజారోగ్యం|जन स्वास्थ्य
Business & Trade|వ్యాపారం మరియు వాణిజ్యం|व्यापार और वाणिज्य
Social Welfare|సాంఘిక సంక్షేమం|समाज कल्याण
Domicile certificate|నివాస ధృవపత్రం|मूल निवास प्रमाणपत्र
Name correction|పేరు సవరణ|नाम में सुधार
Identity verification|గుర్తింపు నిర్ధారణ|पहचान सत्यापन
Record search|రికార్డు శోధన|रिकॉर्ड खोज
Certified copy|ధృవీకృత నకలు|प्रमाणित प्रति
Priority certificate|ప్రాధాన్య ధృవపత్రం|प्राथमिकता प्रमाणपत्र
Vehicle registration|వాహన నమోదు|वाहन पंजीकरण
Address update|చిరునామా మార్పు|पता बदलें
Fitness certificate|ఫిట్‌నెస్ ధృవపత్రం|फिटनेस प्रमाणपत्र
Learner permit|లెర్నర్ పర్మిట్|लर्नर परमिट
Permit renewal|పర్మిట్ పునరుద్ధరణ|परमिट नवीनीकरण
Ownership transfer|యాజమాన్య బదిలీ|स्वामित्व हस्तांतरण
Duplicate licence|లైసెన్స్ నకలు|लाइसेंस की प्रतिलिपि
Priority licence|ప్రాధాన్య లైసెన్స్|प्राथमिकता लाइसेंस
Land record|భూమి రికార్డు|भूमि अभिलेख
Tax receipt|పన్ను రసీదు|कर रसीद
Property assessment|ఆస్తి మదింపు|संपत्ति मूल्यांकन
Deed copy|దస్తావేజు నకలు|दस्तावेज़ की प्रति
Tax correction|పన్ను సవరణ|कर सुधार
Mutation request|పేరు మార్పు అభ్యర్థన|नामांतरण आवेदन
Ownership record|యాజమాన్య రికార్డు|स्वामित्व अभिलेख
Priority assessment|ప్రాధాన్య మదింపు|प्राथमिकता मूल्यांकन
Clinic appointment|క్లినిక్ అపాయింట్‌మెంట్|क्लिनिक अपॉइंटमेंट
Health certificate|ఆరోగ్య ధృవపత్రం|स्वास्थ्य प्रमाणपत्र
Vaccination record|టీకాల రికార్డు|टीकाकरण रिकॉर्ड
Sanitation inspection|పారిశుద్ధ్య తనిఖీ|स्वच्छता निरीक्षण
Health card|ఆరోగ్య కార్డు|स्वास्थ्य कार्ड
Clinic registration|క్లినిక్ నమోదు|क्लिनिक पंजीकरण
Record update|రికార్డు మార్పు|रिकॉर्ड अपडेट
Health permit|ఆరోగ్య అనుమతి|स्वास्थ्य अनुमति
Priority clinic|ప్రాధాన్య క్లినిక్|प्राथमिकता क्लिनिक
Trade licence|వ్యాపార లైసెన్స్|व्यापार लाइसेंस
Shop registration|దుకాణం నమోదు|दुकान पंजीकरण
Vendor permit|విక్రేత అనుమతి|विक्रेता परमिट
Business renewal|వ్యాపార పునరుద్ధరణ|व्यवसाय नवीनीकरण
Commercial permit|వాణిజ్య అనుమతి|वाणिज्यिक परमिट
Trade certificate|వ్యాపార ధృవపత్రం|व्यापार प्रमाणपत्र
Business name update|వ్యాపార పేరు మార్పు|व्यवसाय का नाम बदलें
Shop inspection|దుకాణం తనిఖీ|दुकान निरीक्षण
Priority permit|ప్రాధాన్య పర్మిట్|प्राथमिकता परमिट
Welfare registration|సంక్షేమ పథకం నమోదు|कल्याण योजना पंजीकरण
Benefit enquiry|లబ్ధి విచారణ|लाभ की जानकारी
Scholarship enquiry|ఉపకార వేతనం విచారణ|छात्रवृत्ति की जानकारी
Document review|పత్రాల పరిశీలన|दस्तावेज़ समीक्षा
Family certificate|కుటుంబ ధృవపత్రం|परिवार प्रमाणपत्र
Disability card|దివ్యాంగుల కార్డు|दिव्यांगता कार्ड
Benefit update|లబ్ధి వివరాల మార్పు|लाभ विवरण अपडेट
Priority welfare|ప్రాధాన్య సంక్షేమ సేవ|प्राथमिकता कल्याण सेवा
My desk|నా సేవలు|मेरी सेवाएँ
Appointments|అపాయింట్‌మెంట్లు|अपॉइंटमेंट
Calendar|క్యాలెండర్|कैलेंडर
Find a service|సేవను వెతకండి|सेवा खोजें
Favourites|ఇష్టమైన సేవలు|पसंदीदा सेवाएँ
Waitlist|వెయిటింగ్ లిస్ట్|प्रतीक्षा सूची
Notifications|నోటిఫికేషన్లు|सूचनाएँ
Complaints|ఫిర్యాదులు|शिकायतें
Search|వెతకండి|खोजें
Service|సేవ|सेवा
Pick a date|తేదీ ఎంచుకోండి|तारीख चुनें
Save|దాచండి|सहेजें
Remove|తొలగించు|हटाएँ
Choose a time|సమయం ఎంచుకోండి|समय चुनें
Full|నిండింది|भरा हुआ
Closed|మూసివేయబడింది|बंद
Seats|ఖాళీలు|सीटें
Book|బుక్ చేయండి|बुक करें
Join waitlist|వెయిటింగ్ లిస్టులో చేరండి|प्रतीक्षा सूची में जुड़ें
Visitor name|సందర్శకుని పేరు|आगंतुक का नाम
Mobile number|మొబైల్ నంబర్|मोबाइल नंबर
Reschedule|సమయం మార్చండి|समय बदलें
Cancel booking|బుకింగ్ రద్దు చేయండి|बुकिंग रद्द करें
Cancel this appointment?|అపాయింట్‌మెంట్ రద్దు చేయాలా?|अपॉइंटमेंट रद्द करें?
Show QR|క్యూఆర్ కోడ్ చూపించు|क्यूआर दिखाएँ
Hide QR|క్యూఆర్ కోడ్ దాచు|क्यूआर छिपाएँ
Ticket PDF|టికెట్ పీడీఎఫ్|टिकट पीडीएफ
Live queue|ప్రస్తుత క్యూ|लाइव कतार
Documents|పత్రాలు|दस्तावेज़
Upload|అప్‌లోడ్ చేయండి|अपलोड करें
Feedback|అభిప్రాయం|प्रतिक्रिया
Submit review|సమీక్ష పంపండి|समीक्षा भेजें
Claim seat|సీటు పొందండి|सीट लें
Leave|నిష్క్రమించు|सूची छोड़ें
Mark all read|అన్నీ చదివినట్లు గుర్తించు|सभी को पढ़ा चिह्नित करें
Send complaint|ఫిర్యాదు పంపండి|शिकायत भेजें
Describe the issue|సమస్య వివరించండి|समस्या बताएँ
No appointments|అపాయింట్‌మెంట్లు లేవు|कोई अपॉइंटमेंट नहीं
No saved services|దాచిన సేవలు లేవు|कोई सहेजी सेवा नहीं
No notifications|సూచనలు లేవు|कोई सूचना नहीं
No active requests|అభ్యర్థనలు లేవు|कोई अनुरोध नहीं
All branches|అన్ని శాఖలు|सभी शाखाएँ
All dates|అన్ని తేదీలు|सभी तारीखें
Refresh|రిఫ్రెష్ చేయండి|रीफ्रेश
Back|వెనక్కి|वापस
Next|తరువాత|अगला
Until|గడువు|समय सीमा
pending|ఆమోదం పెండింగ్‌లో ఉంది|अनुमोदन लंबित
approved|ఆమోదించబడింది|स्वीकृत
rejected|తిరస్కరించబడింది|अस्वीकृत
booked|బుక్ అయింది|बुक किया गया
checked_in|వచ్చారు|चेक इन
serving|సేవ కొనసాగుతోంది|सेवा जारी
served|సేవ పూర్తయింది|सेवा पूर्ण
no_show|హాజరు కాలేదు|अनुपस्थित
cancelled|రద్దయింది|रद्द
waiting|వేచి ఉన్నారు|प्रतीक्षारत
offered|సీటు అందుబాటులో ఉంది|सीट उपलब्ध
open|తెరిచి ఉంది|खुला
resolved|పరిష్కరించబడింది|समाधान हुआ
in progress|పరిశీలనలో ఉంది|प्रगति पर
No open slots|ఖాళీలు లేవు|कोई समय उपलब्ध नहीं
Apply change|మార్పు వర్తింపజేయండి|बदलाव करें
Use the new QR after changing dates.|తేదీ మారిన తర్వాత కొత్త క్యూఆర్ వాడండి.|तारीख बदलने पर नया क्यूआर उपयोग करें।
Show only to counter staff.|కౌంటర్ సిబ్బందికి మాత్రమే చూపించండి.|केवल काउंटर कर्मचारी को दिखाएँ।
Choose a full time slot under Find a service to join.|సేవను వెతికి నిండిన సమయాన్ని ఎంచుకోండి.|सूची में जुड़ने के लिए सेवा में भरा हुआ समय चुनें।
People ahead|మీ ముందు ఉన్నవారు|आपसे आगे
Minutes|నిమిషాలు|मिनट
View|చూడండి|देखें
Birth certificate|జనన ధృవపత్రం|जन्म प्रमाणपत्र
Marriage certificate|వివాహ ధృవపత్రం|विवाह प्रमाणपत्र
Driving licence|డ్రైవింగ్ లైసెన్స్|ड्राइविंग लाइसेंस
Death certificate|మరణ ధృవపత్రం|मृत्यु प्रमाणपत्र
Income certificate|ఆదాయ ధృవపత్రం|आय प्रमाणपत्र
Property tax|ఆస్తి పన్ను|संपत्ति कर`
  .split("\n")
  .map((x) => x.split("|"));
const keys = [
  "tickets",
  "calendar",
  "services",
  "favourites",
  "wait",
  "inbox",
  "complaints",
];
const langs = ["en-IN", "te-IN", "hi-IN"];
function Visitor({ t, user }: any) {
  return (
    <>
      <input
        aria-label={t("Visitor name")}
        name="name"
        defaultValue={user.username}
        required
        minLength={2}
        placeholder={t("Visitor name")}
      />
      <input
        name="phone"
        type="tel"
        pattern="[0-9]{10}"
        required
        aria-label={t("Mobile number")}
        placeholder={t("Mobile number")}
      />
    </>
  );
}
function Calendar({ rows, t, locale, select, selected }: any) {
  const [month, change] = useState(new Date());
  const y = month.getFullYear(),
    m = month.getMonth(),
    start = new Date(y, m, 1).getDay(),
    len = new Date(y, m + 1, 0).getDate();
  return (
    <Panel>
      <div className="spread">
        <button className="alt" onClick={() => change(new Date(y, m - 1, 1))}>
          ‹ {t("Back")}
        </button>
        <h3>
          {month.toLocaleString(locale, { month: "long", year: "numeric" })}
        </h3>
        <button className="alt" onClick={() => change(new Date(y, m + 1, 1))}>
          {t("Next")} ›
        </button>
      </div>
      <br />
      <div className="calendar">
        {Array.from({ length: 7 }, (_, i) => (
          <small key={i}>
            {new Date(2025, 5, 1 + i).toLocaleDateString(locale, {
              weekday: "short",
            })}
          </small>
        ))}
        {Array.from({ length: start }, (_, i) => (
          <div key={"pad" + i} />
        ))}
        {Array.from({ length: len }, (_, i) => {
          const d = new Date(y, m, i + 1),
            key =
              d.getFullYear() +
              "-" +
              String(m + 1).padStart(2, "0") +
              "-" +
              String(i + 1).padStart(2, "0"),
            on = rows.filter((b: any) => b.appointment_date === key);
          return (
            <button
              key={key}
              className={selected === key ? "selected" : ""}
              onClick={() => select(key)}
            >
              {i + 1}
              {on.length > 0 && (
                <>
                  <em>{on.length}</em>
                  <span>{t(on[0].service_name)}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
      <button className="alt mt-3" onClick={() => select("")}>
        {t("All dates")}
      </button>
    </Panel>
  );
}
function Slot({ service, b, t, user, post, go, load }: any) {
  const [date, setDate] = useState(today()),
    [time, setTime] = useState("");
  const { data, error } = useData(
    "/api/services/" + service + "/availability/?date=" + date,
  );
  const selected = data?.find((x: any) => x.time_slot === time);
  return (
    <div className="focus">
      <label>
        {t("Pick a date")}
        <input
          type="date"
          min={today()}
          value={date}
          onChange={(e) => {
            if (e.target.value) {
              setDate(e.target.value);
              setTime("");
            }
          }}
        />
      </label>
      <p className="mt-3">{error || t("Choose a time")} · IST</p>
      <div className="line">
        {data?.map((x: any) => (
          <button
            key={x.time_slot}
            disabled={x.closed || (!!b && !x.is_available)}
            className={x.time_slot === time ? "" : "alt"}
            onClick={() => setTime(x.time_slot)}
          >
            {x.time_slot} ·{" "}
            {x.closed
              ? t("Closed")
              : x.is_available
                ? x.remaining_seats + " " + t("Seats")
                : t("Full")}
          </button>
        ))}
      </div>
      {b && <small>{t("Use the new QR after changing dates.")}</small>}
      {selected &&
        !selected.closed &&
        (b ? (
          <button
            onClick={() =>
              post("move", { id: b.id, day: date, slot: time }).then(
                (ok: boolean) => ok && go(0),
              )
            }
          >
            {t("Apply change")}
          </button>
        ) : !selected.is_available ? (
          <button
            onClick={() =>
              post("wait", { service, day: date, slot: time }).then(
                (ok: boolean) => ok && go(4),
              )
            }
          >
            {t("Join waitlist")}
          </button>
        ) : (
          <Form
            submit={async (v: any) => {
              await apiFetch("/api/bookings/", {
                method: "POST",
                body: {
                  service,
                  appointment_date: date,
                  time_slot: time,
                  visitor_name: v.name,
                  visitor_phone: v.phone,
                },
              });
              await load();
              go(0);
              toast.success("✓");
            }}
          >
            <Visitor user={user} t={t} />
            <button>{t("Book")}</button>
          </Form>
        ))}
    </div>
  );
}
function QR({ id, t }: any) {
  const { data, error } = useData("/api/ticket/" + id + "/qr/");
  return (
    <div className="focus">
      <small>{t("Show only to counter staff.")}</small>
      {error ||
        (data && (
          <>
            <img className="ticket" alt="QR" src={data.image} />
            <code className="break-all text-xs">{data.code}</code>
          </>
        ))}
    </div>
  );
}
function Live({ b, t }: any) {
  const { data } = useData("/api/bookings/" + b.id + "/", 15000);
  return data ? (
    <div className="focus">
      {t(data.status)} · {data.counter_name} · {t("People ahead")}{" "}
      {data.people_ahead} · {data.estimated_wait_minutes} {t("Minutes")}
    </div>
  ) : null;
}
function StarRating() {
  const [stars, setStars] = useState(5);
  const [hovered, setHovered] = useState(0);

  const current = hovered || stars;

  return (
    <div
      role="radiogroup"
      aria-label="Rating"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        padding: "6px 10px",
        border: "1px solid #dbe3f0",
        borderRadius: "12px",
        background: "#ffffff",
      }}
    >
      <input type="hidden" name="stars" value={stars} />

      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={stars === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          title={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => setStars(n)}
          onMouseEnter={() => setHovered(n)}
          onMouseLeave={() => setHovered(0)}
          style={{
            appearance: "none",
            WebkitAppearance: "none",
            background: "transparent",
            border: "none",
            boxShadow: "none",
            outline: "none",
            padding: "0 2px",
            margin: 0,
            minWidth: 0,
            width: "auto",
            height: "auto",
            fontSize: "28px",
            lineHeight: 1,
            cursor: "pointer",
            color: n <= current ? "#f59e0b" : "#cbd5e1",
            transform: hovered === n ? "scale(1.12)" : "scale(1)",
            transition: "color 120ms ease, transform 120ms ease",
          }}
        >
          ★
        </button>
      ))}
    </div>
  );
}
function Appointment(props: any) {
  const { b, t, post, load, go } = props;
  const [view, open] = useState("");
  const toggle = (key: string) => open(key === view ? "" : key);
  return (
    <Panel>
      <div className="spread">
        <div>
          <small>
            {b.token_number} · {t(b.branch)} / {b.counter}
          </small>
          <h2>{t(b.service_name)}</h2>
        </div>
        <div>
          <span className={"tag " + (b.approval === "pending" ? "warn" : "")}>
            {t(b.approval)}
          </span>{" "}
          <span className="tag">{t(b.status)}</span>
        </div>
      </div>
      <p>
        {b.appointment_date} · {b.time_slot} IST · {rupees(b.fee_charged)}
      </p>
      {b.reason && <p>{b.reason}</p>}
      <div className="line">
        {b.status === "booked" && (
          <button onClick={() => toggle("qr")}>
            {t(view === "qr" ? "Hide QR" : "Show QR")}
          </button>
        )}
        <button
          className="alt"
          onClick={() =>
            download("ticket/" + b.id + "/pdf/", b.token_number + ".pdf")
          }
        >
          {t("Ticket PDF")}
        </button>
        {b.status === "booked" && (
          <button className="alt" onClick={() => toggle("move")}>
            {t("Reschedule")}
          </button>
        )}
        {b.approval === "approved" && (
          <button className="alt" onClick={() => toggle("live")}>
            {t("Live queue")}
          </button>
        )}
        {(b.status === "booked" || b.documents.length > 0) && (
          <button className="alt" onClick={() => toggle("files")}>
            {t("Documents")} ({b.documents.length})
          </button>
        )}
        {b.can_cancel && (
          <button
            className="alt"
            onClick={async () => {
              if (confirm(t("Cancel this appointment?"))) {
                try {
                  await apiFetch("/api/bookings/" + b.id + "/cancel/", {
                    method: "POST",
                  });
                  open("");
                  await load();
                } catch (e: any) {
                  toast.error(e.message);
                }
              }
            }}
          >
            {t("Cancel booking")}
          </button>
        )}
      </div>
      {view === "live" && <Live b={b} t={t} />}
      {view === "qr" && <QR id={b.id} t={t} />}
      {view === "move" && (
        <Slot
          {...props}
          service={b.service}
          go={(i: number) => {
            open("");
            go(i);
          }}
        />
      )}
      {view === "files" && (
        <div className="focus">
          {b.documents.map((doc: any) => (
            <div key={doc.id} className="line">
              <button
                onClick={() => download("document/" + doc.id + "/", doc.name)}
              >
                {doc.name}
              </button>
              {b.status === "booked" && (
                <button
                  className="alt"
                  onClick={() => post("remove", { id: b.id, document: doc.id })}
                >
                  {t("Remove")}
                </button>
              )}
            </div>
          ))}
          {b.status === "booked" && (
            <Form
              submit={(_: any, f: any) => {
                const fd = new FormData(f);
                fd.append("id", String(b.id));
                return post("upload", fd);
              }}
            >
              <label>
                PDF, PNG, JPEG · 3 MB
                <input
                  name="file"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  required
                />
              </label>
              <button>{t("Upload")}</button>
            </Form>
          )}
        </div>
      )}
      {b.status === "served" &&
        (b.stars ? (
          <p>
            {"★".repeat(b.stars)} {b.comment}
          </p>
        ) : (
          <Form submit={(v: any) => post("review", { ...v, id: b.id })}>
           <StarRating />
            <input
              name="comment"
              required
              placeholder={t("Feedback")}
              maxLength={600}
            />
            <button>{t("Submit review")}</button>
          </Form>
        ))}
    </Panel>
  );
}
export default function Desk() {
  const { user } = useAuth(),
    [params, setParams] = useSearchParams();
  const [lang, setLang] = useState(+(localStorage.getItem("qw-lang") || "0"));
  const t = (x: string) => words.find((w) => w[0] === x)?.[lang] || x;
  const [filter, search] = useState(""),
    [branch, choose] = useState(""),
    [selected, set] = useState(""),
    [pick, setPick] = useState(Number(params.get("service")));
  const tab = Math.max(0, keys.indexOf(params.get("view") || "tickets"));
  const go = (i: number) => {
    set("");
    search("");
    choose("");
    setPick(0);
    setParams({ view: keys[i] });
  };
  const { data: d, load, error } = useData("/api/desk/", 5000);
  const inbox = useData("/api/inbox/", 5000);
  const { post } = useActions("desk", async () => {
    await load();
    await inbox.load();
  });
  useEffect(() => {
    setPick(Number(params.get("service")));
  }, [params]);
  if (!d) return <Load error={error} load={load} />;
  const services = d.services.filter(
    (s: any) =>
      (tab !== 3 || d.favourites.includes(s.id)) &&
      (!branch || s.branch__name === branch) &&
      [s.name, s.department, t(s.name), t(s.department)]
        .join(" ")
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );
  const bookings = d.bookings.filter(
    (b: any) =>
      (!selected || b.appointment_date === selected) &&
      (!params.get("ticket") || b.id === Number(params.get("ticket"))),
  );
  const props = { post, load, user, go, t };
  return (
    <div className="desk" lang={langs[lang]}>
      <div className="spread">
        <div>
          <small>QueueWise / {user?.username}</small>
          <h1>{t("My desk")}</h1>
        </div>
        <div className="line">
          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => {
              localStorage.setItem("qw-lang", e.target.value);
              setLang(+e.target.value);
            }}
          >
            {["English", "తెలుగు", "हिन्दी"].map((x, i) => (
              <option value={i} key={i}>
                {x}
              </option>
            ))}
          </select>
          <button
            className="alt"
            onClick={() => {
              load();
              inbox.load();
            }}
          >
            {t("Refresh")}
          </button>
        </div>
      </div>
      <Tabs
        tab={tab}
        choose={go}
        values={[
          "Appointments",
          "Calendar",
          "Find a service",
          "Favourites",
          "Waitlist",
          "Notifications",
          "Complaints",
        ].map(t)}
      />
      {error && <p role="alert">{error}</p>}
      {tab === 1 && (
        <Calendar
          rows={d.bookings}
          selected={selected}
          select={set}
          locale={langs[lang]}
          t={t}
        />
      )}
      {tab < 2 &&
        (bookings.length ? (
          bookings.map((b: any) => (
            <Appointment
              key={b.id + "-" + b.appointment_date + b.time_slot}
              b={b}
              {...props}
            />
          ))
        ) : (
          <Panel title={t("No appointments")}>
            <button onClick={() => go(2)}>{t("Find a service")}</button>
          </Panel>
        ))}
      {(tab === 2 || tab === 3) && (
        <Panel>
          <div className="line">
            <input
              placeholder={t("Search")}
              value={filter}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label={t("All branches")}
              value={branch}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">{t("All branches")}</option>
              {Array.from(
                new Set<string>(d.services.map((x: any) => x.branch__name)),
              ).map((x) => (
                <option value={x} key={x}>
                  {t(x)}
                </option>
              ))}
            </select>
          </div>
          {!services.length && (
            <p>{tab === 3 ? t("No saved services") : "—"}</p>
          )}
          {[...services]
            .sort(
              (a: any, b: any) =>
                Number(b.id === Number(params.get("service"))) -
                Number(a.id === Number(params.get("service"))),
            )
            .map((s: any) => (
              <div key={s.id} className="row">
                <div className="spread">
                  <div>
                    <small>
                      {t(s.branch__name)} · {t(s.department)}
                    </small>
                    <h3>
                      {t(s.name)} · {rupees(s.fee)}
                    </h3>
                  </div>
                  <div className="line">
                    <button
                      className="alt"
                      onClick={() => post("favourite", { service: s.id })}
                    >
                      {d.favourites.includes(s.id)
                        ? "♥ " + t("Remove")
                        : "♡ " + t("Save")}
                    </button>
                    <button onClick={() => setPick(s.id === pick ? 0 : s.id)}>
                      {t("Choose a time")}
                    </button>
                  </div>
                </div>
                {pick === s.id && <Slot service={s.id} {...props} />}
              </div>
            ))}
        </Panel>
      )}
      {tab === 4 && (
        <Panel title={t("Waitlist")}>
          <p>{t("Choose a full time slot under Find a service to join.")}</p>
          {!d.wait.length && <small>{t("No active requests")}</small>}
          {d.wait.map((w: any) => (
            <div className="row" key={w.id}>
              <h3>
                {t(w.service__name)} · {w.day} / {w.slot}
              </h3>
              <span className="tag">{t(w.status)}</span>
              {w.status === "offered" && (
                <>
                  <p>
                    {t("Until")} {stamp(w.expires)} IST
                  </p>
                  <Form submit={(v: any) => post("claim", { ...v, id: w.id })}>
                    <Visitor t={t} user={user} />
                    <button>{t("Claim seat")}</button>
                  </Form>
                </>
              )}
              <button
                className="alt ml-2"
                onClick={() => post("leave", { id: w.id })}
              >
                {t("Leave")}
              </button>
            </div>
          ))}
        </Panel>
      )}
      {tab === 5 && (
        <Panel title={t("Notifications")}>
          <button className="alt" onClick={() => post("read")}>
            {t("Mark all read")}
          </button>
          {!inbox.data?.items.length && <p>{t("No notifications")}</p>}
          {inbox.data?.items.map((n: any) => (
            <div className="row" key={n.id}>
              <small>
                {!n.read ? "● " : ""}
                {stamp(n.created)}
              </small>
              {n.message}
            </div>
          ))}
        </Panel>
      )}
      {tab === 6 && (
        <Panel title={t("Complaints")}>
          <Form submit={(v: any) => post("complaint", v)}>
            <textarea
              name="message"
              required
              placeholder={t("Describe the issue")}
              maxLength={1000}
            />
            <button>{t("Send complaint")}</button>
          </Form>
          {d.complaints.map((x: any) => (
            <div key={x.id} className="row">
              <small>
                #{x.id} · {t(x.status)}
              </small>
              <p>{x.message}</p>
              {x.reply && <p className="focus">{x.reply}</p>}
            </div>
          ))}
        </Panel>
      )}
    </div>
  );
}
