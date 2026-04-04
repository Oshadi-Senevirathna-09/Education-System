import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import appLogo from "../assets/logo1.png";
import heroImg from "../assets/home2.jpg";
import teamImg from "../assets/home1.jpg";

const logos = ["Vision", "Flash", "Snowflake", "Proline", "Hitech", "Invert"];

const courses = [
  {
    title: "Paper library",
    desc: "Browse O/L and A/L ICT papers organized by unit so you can revise with structure.",
    icon: "★",
    tone: "blue",
  },
  {
    title: "Submissions",
    desc: "Upload scanned answers securely. Track what you have sent and what is pending.",
    icon: "◉",
    tone: "green",
  },
  {
    title: "Marked scripts",
    desc: "Download corrected work from admin when marking is complete, all in one place.",
    icon: "▢",
    tone: "amber",
  },
  {
    title: "Progress",
    desc: "See free-paper eligibility and your history so you always know where you stand.",
    icon: "</>",
    tone: "violet",
  },
];

const steps = [
  { n: "01", title: "Choose a paper", text: "Pick a unit and download the paper you want to attempt." },
  { n: "02", title: "Submit answers", text: "Complete your work and upload scans through the student portal." },
  { n: "03", title: "Get feedback", text: "Receive marked scripts and notes from your instructor team." },
];

export function Home() {
  const { auth, logout } = useAuth();

  return (
    <div className="landPage">
      <header className="landHeader">
        <div className="landHeaderInner">
          <Link to="/" className="landLogo">
            <span className="landLogoMark" aria-hidden />
            <img src={appLogo} alt="" className="landLogoImg" />
            <span className="landLogoText">Revision Portal</span>
          </Link>
          <nav className="landNav" aria-label="Primary">
            <a href="#top">Home</a>
            <a href="#about">About</a>
            <a href="#courses">Courses</a>
            <a href="#contact">Contact</a>
          </nav>
          <div className="landHeaderActions">
            {auth.status === "student" && (
              <>
                <span className="landGreet muted">Hi, {auth.user.fullName.split(" ")[0]}</span>
                <Link to="/student" className="landLinkBtn">
                  Dashboard
                </Link>
                <button type="button" className="landLinkBtn landLinkBtnBare" onClick={logout}>
                  Log out
                </button>
              </>
            )}
            {auth.status === "admin" && (
              <>
                <span className="landGreet muted">Admin</span>
                <Link to="/admin" className="landLinkBtn">
                  Dashboard
                </Link>
                <button type="button" className="landLinkBtn landLinkBtnBare" onClick={logout}>
                  Log out
                </button>
              </>
            )}
            {auth.status === "anonymous" && (
              <>
                <Link to="/login" className="landLinkBtn">
                   Login
                </Link>
                <Link to="/signup" className="landBtnPrimary landBtnPrimarySm">
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="landHero" id="top">
        <div className="landHeroInner">
          <div className="landHeroCopy">
            <p className="landKicker">Trusted revision platform</p>
            <h1 className="landHeroTitle">
              We&apos;re your ICT <span className="landAccentBlue">papers</span> and{" "}
              <span className="landAccentGreen">submissions</span> hub!
            </h1>
            <p className="landHeroLead">
              Upload papers as staff, practise as a student, and submit scanned answers for marking—all in one
              calm, focused workspace built for O/L and A/L ICT.
            </p>
            <div className="landHeroCtas">
              {auth.status === "anonymous" ? (
                <>
                  <Link to="/signup" className="landBtnPrimary">
                    Get started
                  </Link>
                </>
              ) : (
                <Link to={auth.status === "admin" ? "/admin" : "/student"} className="landBtnPrimary">
                  Open dashboard
                </Link>
              )}
            </div>
          </div>
          <div className="landHeroVisual">
            <div className="landHeroImgWrap">
              <img src={heroImg} alt="" className="landHeroImg" />
              
            </div>
          </div>
        </div>
      </section>

      <section className="landTrust">
        <p className="landTrustTitle">Trusted by students and schools who take ICT revision seriously.</p>
        <div className="landLogos">
          {logos.map((name) => (
            <div key={name} className="landLogoChip">
              {name}
            </div>
          ))}
        </div>
      </section>

      <section className="landSection" id="courses">
        <div className="landSectionHead">
          <h2>High-impact tools to take you to the next level</h2>
          <p className="muted">
            Everything mirrors what you already use on login and sign up simple forms, clear type, and bold actions.
          </p>
        </div>
        <div className="landCardGrid">
          {courses.map((c) => (
            <article key={c.title} className="landFeatureCard">
              <div className={`landFeatureIcon landFeatureIcon-${c.tone}`}>{c.icon}</div>
              <h3>{c.title}</h3>
              <p>{c.desc}</p>
              <button type="button" className="landIconCircleBtn" aria-label="Learn more">
                →
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="landSplit" id="about">
        <div className="landSplitMedia">
          <img src={teamImg} alt="" className="landSplitImg" />
        </div>
        <div className="landSplitCopy">
          <h2>We are an extension of your classroom team</h2>
          <p className="muted">
            Staff keep the library current; students stay on track with submissions and feedback—without juggling
            scattered files or threads.
          </p>
          {auth.status === "anonymous" && (
            <Link to="/signup" className="landBtnPrimary landBtnPrimaryInline">
              Join the portal
            </Link>
          )}
        </div>
      </section>

      <section className="landStepsSection">
        <h2 className="landStepsHeading">Three simple steps to complete a paper cycle</h2>
        <div className="landSteps">
          {steps.map((s) => (
            <div key={s.n} className="landStepCard">
              <span className="landStepNum">{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {auth.status === "student" && (
        <section className="landWelcomeBanner">
          <div>
            <div className="title">Welcome back, {auth.user.fullName}</div>
            <div className="muted small">{auth.user.email}</div>
            <div className="muted small">
              First paper free: {auth.user.freePaperId ? "claimed (after first download)" : "available"}
            </div>
          </div>
          <Link to="/student" className="landBtnPrimary landBtnPrimarySm">
            Go to dashboard
          </Link>
        </section>
      )}

      {auth.status === "admin" && (
        <section className="landWelcomeBanner">
          <div className="title">Admin mode</div>
          <Link to="/admin" className="landBtnPrimary landBtnPrimarySm">
            Open admin dashboard
          </Link>
        </section>
      )}

      <footer className="landFooter">
        <div className="landFooterInner">
          <div className="landFooterBrand">
            <Link to="/" className="landFooterLogo">
              <img src={appLogo} alt="" />
              <span>Revision Portal</span>
            </Link>
            <p>
              ICT revision papers, student submissions, and marked scripts—organized for O/L and A/L in one portal.
            </p>
          </div>
          <div className="landFooterCols">
            <div>
              <h4>About</h4>
              <ul>
                
            
                <li>
                  <a href="#contact">Contact</a>
                </li>
              </ul>
            </div>
            <div>
              <h4>Resources</h4>
              <ul>
                <li>
                  <Link to="/login">Student login</Link>
                </li>
                <li>
                  <Link to="/signup">Sign up</Link>
                </li>
                <li>
                  <a href="#top">Home</a>
                </li>
              </ul>
            </div>
            <div>
              <h4>Legals</h4>
              <ul>
               
               
                <li>
                  <Link to="/admin/login" className="landStaffLogin">
                    Staff Login
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
