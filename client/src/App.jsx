import { useState, useEffect } from "react";
import {
  BrowserRouter,
  NavLink,
  Routes,
  Route,
} from "react-router-dom";

import {
  Search,
  Play,
  ArrowRight,
  Plus,
  LayoutDashboard,
  BookOpen,
  Clock,
  Settings,
  Brain,
  Trash2,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Flame,
  Target,
  Pencil,
  Check,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

import "./App.css";
import StudyRoom from "./study/StudyRoom.jsx";
import { parseYouTubeUrl } from "./youtube.js";

// ---------------- SIDEBAR ----------------

function Sidebar({ onClose, onNavigate }) {
  return (
    <aside
      className="sidebar"
      onClick={(event) => event.target.closest("a") && onNavigate()}
    >
      <button
        type="button"
        className="sidebar-toggle sidebar-close"
        onClick={onClose}
        title="Close sidebar"
        aria-label="Close sidebar"
      >
        <PanelLeftClose size={18} />
      </button>

      <div className="logo">
        <Brain size={28} />
        <span>FocusLearn</span>
      </div>

      <p className="nav-label">MENU</p>

      <nav>
        <NavLink to="/" end>
          <LayoutDashboard size={20} />
          Home
        </NavLink>

        <NavLink to="/courses">
          <BookOpen size={20} />
          My Courses
        </NavLink>

        <NavLink to="/study">
          <Clock size={20} />
          Study Room
        </NavLink>

        <NavLink to="/progress">
          <ChartNoAxesCombined size={20} />
          Progress
        </NavLink>
      </nav>

      <div className="sidebar-bottom">
        <NavLink to="/settings">
          <Settings size={20} />
          Settings
        </NavLink>
      </div>
    </aside>
  );
}

// ---------------- WEEKLY STUDY TIME ----------------

function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function WeeklyStudyChart({ dailyStudySeconds }) {
  const days = [];

  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - offset);

    const key = getLocalDateKey(date);
    days.push({
      key,
      label: date.toLocaleDateString(undefined, { weekday: "short" }),
      seconds: dailyStudySeconds[key] || 0,
    });
  }

  const maxSeconds = Math.max(...days.map((day) => day.seconds), 3600);
  const totalSeconds = days.reduce((total, day) => total + day.seconds, 0);
  const totalHours = Math.floor(totalSeconds / 3600);
  const totalMinutes = Math.floor((totalSeconds % 3600) / 60);

  return (
    <section className="weekly-study-card">
      <div className="weekly-study-header">
        <div>
          <h2>Weekly Study Time</h2>
          <p>Your tracked time over the last 7 days</p>
        </div>
        <strong className="weekly-study-total">
          {totalHours}h {totalMinutes}m
        </strong>
      </div>

      <div
        className="weekly-study-bars"
        role="img"
        aria-label={`Weekly study time chart. Total ${totalHours} hours and ${totalMinutes} minutes.`}
      >
        {days.map((day) => {
          const hours = Math.floor(day.seconds / 3600);
          const minutes = Math.floor((day.seconds % 3600) / 60);
          const barHeight =
            day.seconds === 0
              ? 4
              : Math.max(8, (day.seconds / maxSeconds) * 100);

          return (
            <div
              key={day.key}
              className="weekly-bar-col"
              title={`${day.key}: ${hours}h ${minutes}m`}
            >
              <span className="weekly-bar-value">
                {day.seconds === 0 ? "—" : `${hours}h ${minutes}m`}
              </span>
              <div
                className="weekly-bar-fill"
                style={{
                  height: `${barHeight}%`,
                  background: day.seconds === 0 ? "#1e293b" : "#6366f1",
                }}
              />
              <span className="weekly-bar-label">{day.label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ---------------- DASHBOARD ----------------

function Dashboard({ totalStudySeconds, dailyStudySeconds }) {
  const [courses, setCourses] = useState(() => {
    try {
      const savedCourses = localStorage.getItem("focuslearn-courses");

      if (savedCourses) {
        return JSON.parse(savedCourses);
      }
    } catch {
      console.error("Could not load saved courses.");
    }

    return [
      {
        title: "Data Structures & Algorithms",
        category: "Programming",
        progress: 65,
        color: "#6366f1",
        lessons: "24 / 36 lessons",
      },
      {
        title: "Complete React Course",
        category: "Web Development",
        progress: 32,
        color: "#0ea5e9",
        lessons: "12 / 38 lessons",
      },
      {
        title: "Python for Beginners",
        category: "Programming",
        progress: 80,
        color: "#f59e0b",
        lessons: "20 / 25 lessons",
      },
    ];
  });

  const [showAddCourse, setShowAddCourse] = useState(false);
  const [courseToRemove, setCourseToRemove] = useState(null);
  const [courseName, setCourseName] = useState("");
  const [playlistUrl, setPlaylistUrl] = useState("");
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [resumePlayback] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("focuslearn-current-playback")) || {}
      );
    } catch {
      return {};
    }
  });
  useEffect(() => {
    localStorage.setItem("focuslearn-courses", JSON.stringify(courses));
  }, [courses]);

  const filteredCourses = courses.filter((course) =>
    course.title.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  function handleAddCourse() {
    setFormError("");
    setFormSuccess("");

    if (!courseName.trim() || !playlistUrl.trim()) {
      setFormError("Please enter both course name and YouTube URL.");
      return;
    }

    const parsed = parseYouTubeUrl(playlistUrl);

    if (!parsed) {
      setFormError("Invalid YouTube link. Please check the URL.");
      return;
    }

    const newCourse = {
      title: courseName.trim(),
      category: parsed.playlistId ? "YouTube Playlist" : "YouTube Video",
      progress: 0,
      color: "#8b5cf6",
      lessons: "0 lessons completed",
      playlistUrl: playlistUrl.trim(),
    };

    setCourses((previousCourses) => [...previousCourses, newCourse]);

    setCourseName("");
    setPlaylistUrl("");
    setFormSuccess("Course added successfully!");
    setShowAddCourse(false);
  }

  function handleRemoveCourse() {
    if (courseToRemove === null) return;
    setCourses((previousCourses) =>
      previousCourses.filter((_, index) => index !== courseToRemove),
    );
    setCourseToRemove(null);
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">YOUR LEARNING SPACE</p>
          <h1>Welcome back, Ankit 👋</h1>
          <p className="subtitle">
            Keep learning. One focused session at a time.
          </p>
        </div>

        <button
          className="add-course-btn"
          onClick={() => setShowAddCourse(true)}
        >
          <Plus size={18} />
          Add Course
        </button>
      </header>

      <div className="search-box">
        <Search size={20} />

        <input
          type="text"
          placeholder="Search your courses..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <section className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Courses in progress</span>
          <h2>{courses.length}</h2>
          <p>Keep up the momentum</p>
        </div>

        <div className="stat-card">
          <span className="stat-label">Total study time</span>

          <h2>
            {Math.floor(totalStudySeconds / 3600)}
            <small>h</small> {Math.floor((totalStudySeconds % 3600) / 60)}
            <small>m</small>
          </h2>

          <p>Time tracked in FocusLearn</p>
        </div>
      </section>

      {resumePlayback.videoUrl && (
        <section className="resume-banner">
          <div>
            <h2>
              {resumePlayback.playlistId
                ? "Resume Your Last Playlist"
                : "Resume Your Last Lesson"}
            </h2>
            <p>Continue from the lesson and timestamp you last watched.</p>
          </div>
          <NavLink
            to="/study"
            state={{ playlistUrl: resumePlayback.videoUrl }}
            className="continue-btn"
          >
            Resume Learning <ArrowRight size={16} />
          </NavLink>
        </section>
      )}

      <WeeklyStudyChart dailyStudySeconds={dailyStudySeconds} />

      <section className="courses-section">
        <div className="section-header">
          <div>
            <h2>Continue Learning</h2>
            <p>Pick up where you left off</p>
          </div>

          <NavLink to="/courses" className="text-btn">
            View all <ArrowRight size={16} />
          </NavLink>
        </div>

        <div className="course-grid">
          {filteredCourses.map((course, index) => (
            <div className="course-card" key={`${course.title}-${index}`}>
              <div
                className="course-thumbnail"
                style={{
                  background: `linear-gradient(135deg, ${course.color || "#6366f1"}2e, #111827)`,
                }}
              >
                <BookOpen size={30} color={course.color || "#818cf8"} />

                <span className="play-icon">
                  <Play size={15} fill="currentColor" />
                </span>
              </div>

              <div className="course-info">
                <span className="course-category">{course.category}</span>

                <h3>{course.title}</h3>

                <div className="progress-details">
                  <span>{course.lessons}</span>
                  <strong>{course.progress}%</strong>
                </div>

                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${course.progress}%`,
                      background: course.color || "#6366f1",
                    }}
                  />
                </div>

                <div className="course-card-actions">
                  {course.playlistUrl ? (
                    <NavLink
                      to="/study"
                      state={{ playlistUrl: course.playlistUrl }}
                      className="continue-btn"
                    >
                      Continue <ArrowRight size={15} />
                    </NavLink>
                  ) : (
                    <p className="course-sample-note">
                      Sample course. Add your own YouTube link to study it.
                    </p>
                  )}

                  <button
                    type="button"
                    className="icon-danger-btn"
                    title="Remove course"
                    aria-label={`Remove ${course.title}`}
                    onClick={() => setCourseToRemove(courses.indexOf(course))}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}

          {filteredCourses.length === 0 && (
            <p>No courses found. Try another search.</p>
          )}
        </div>
      </section>

      {courseToRemove !== null && (
        <div className="modal-overlay" role="presentation">
          <div
            className="modal remove-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-course-title"
          >
            <h2 id="remove-course-title">Remove course?</h2>
            <p>
              Are you sure you want to remove{" "}
              <strong>{courses[courseToRemove]?.title}</strong> from your
              courses?
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="cancel-btn"
                onClick={() => setCourseToRemove(null)}
              >
                Keep Course
              </button>
              <button
                type="button"
                className="remove-confirm-btn"
                onClick={handleRemoveCourse}
              >
                Yes, Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddCourse && (
        <div className="modal-overlay">
          <div className="modal">
            <h2>Add a new course</h2>
            <p>Import a YouTube playlist to start learning.</p>

            <input
              type="text"
              placeholder="Course name"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
            />

            <input
              type="text"
              placeholder="YouTube playlist URL"
              value={playlistUrl}
              onChange={(e) => setPlaylistUrl(e.target.value)}
            />
            {formError && (
              <p
                style={{ color: "#dc2626", margin: "8px 0", fontSize: "14px" }}
              >
                {formError}
              </p>
            )}

            <div className="modal-actions">
              <button
                className="cancel-btn"
                onClick={() => setShowAddCourse(false)}
              >
                Cancel
              </button>

              <button className="add-course-btn" onClick={handleAddCourse}>
                Import Course
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- MY COURSES ----------------

function Courses() {
  const [courseToRemove, setCourseToRemove] = useState(null);
  const [courses, setCourses] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("focuslearn-courses")) || [];
    } catch {
      return [];
    }
  });

  function handleRemoveCourse() {
    if (courseToRemove === null) return;

    setCourses((previousCourses) => {
      const updatedCourses = previousCourses.filter(
        (_, index) => index !== courseToRemove,
      );
      localStorage.setItem(
        "focuslearn-courses",
        JSON.stringify(updatedCourses),
      );
      return updatedCourses;
    });
    setCourseToRemove(null);
  }

  return (
    <div className="dashboard">
      <p className="eyebrow">YOUR LIBRARY</p>
      <h1>My Courses</h1>
      <p className="subtitle">All your learning courses in one place.</p>

      <div className="course-grid">
        {courses.map((course, index) => (
          <div className="course-card" key={`${course.title}-${index}`}>
            <div
              className="course-thumbnail"
              style={{
                background: `linear-gradient(135deg, ${course.color || "#6366f1"}2e, #111827)`,
              }}
            >
              <BookOpen size={30} color={course.color || "#818cf8"} />
            </div>

            <div className="course-info">
              <span className="course-category">{course.category}</span>

              <h3>{course.title}</h3>

              <div className="progress-details">
                <span>{course.lessons}</span>
                <strong>{course.progress}%</strong>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${course.progress}%`,
                    background: course.color || "#6366f1",
                  }}
                />
              </div>

              <div className="course-card-actions">
                {course.playlistUrl ? (
                  <NavLink
                    to="/study"
                    state={{ playlistUrl: course.playlistUrl }}
                    className="continue-btn"
                  >
                    Study Course <ArrowRight size={15} />
                  </NavLink>
                ) : (
                  <p className="course-sample-note">
                    Sample course. Add your own YouTube link to study it.
                  </p>
                )}

                <button
                  type="button"
                  className="icon-danger-btn"
                  title="Remove course"
                  aria-label={`Remove ${course.title}`}
                  onClick={() => setCourseToRemove(index)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          </div>
        ))}

        {courses.length === 0 && (
          <p>No courses added yet. Add a course from the Home page.</p>
        )}
      </div>

      {courseToRemove !== null && (
        <div className="modal-overlay" role="presentation">
          <div
            className="modal remove-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-course-title"
          >
            <h2 id="remove-course-title">Remove course?</h2>
            <p>
              Are you sure you want to remove{" "}
              <strong>{courses[courseToRemove]?.title}</strong> from your
              courses?
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="cancel-btn"
                onClick={() => setCourseToRemove(null)}
              >
                Keep Course
              </button>
              <button
                type="button"
                className="remove-confirm-btn"
                onClick={handleRemoveCourse}
              >
                Yes, Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- PROGRESS ----------------

function formatDuration(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function Progress({
  dailyStudySeconds,
  completedLessonIdsByDate,
  studySessionsByDate,
  dailyGoals,
  setDailyGoals,
}) {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(getLocalDateKey(new Date()));
  const [showGoalEditor, setShowGoalEditor] = useState(false);
  const [goalHours, setGoalHours] = useState(
    String(Math.floor(dailyGoals.studyMinutes / 60)),
  );
  const [goalMinutes, setGoalMinutes] = useState(
    String(dailyGoals.studyMinutes % 60),
  );
  const [goalLessons, setGoalLessons] = useState(String(dailyGoals.lessons));
  const todayKey = getLocalDateKey(new Date());
  const todaySeconds = dailyStudySeconds[todayKey] || 0;
  const todayLessons = (completedLessonIdsByDate[todayKey] || []).length;
  const studyTargetSeconds = dailyGoals.studyMinutes * 60;
  const timeProgress =
    studyTargetSeconds > 0
      ? Math.min(100, (todaySeconds / studyTargetSeconds) * 100)
      : 0;
  const lessonProgress =
    dailyGoals.lessons > 0
      ? Math.min(100, (todayLessons / dailyGoals.lessons) * 100)
      : 0;
  const totalStudySeconds = Object.values(dailyStudySeconds).reduce(
    (sum, value) => sum + (Number(value) || 0),
    0,
  );
  const activeDays = Object.keys(dailyStudySeconds).filter(
    (key) => dailyStudySeconds[key] > 0,
  ).length;
  const totalSessions = Object.values(studySessionsByDate).reduce(
    (sum, value) => sum + (Number(value) || 0),
    0,
  );
  const averageSeconds = activeDays ? totalStudySeconds / activeDays : 0;

  let streak = 0;
  const streakDate = new Date();
  streakDate.setHours(0, 0, 0, 0);
  if (!(dailyStudySeconds[todayKey] > 0))
    streakDate.setDate(streakDate.getDate() - 1);
  while (dailyStudySeconds[getLocalDateKey(streakDate)] > 0) {
    streak += 1;
    streakDate.setDate(streakDate.getDate() - 1);
  }

  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthDays = Array.from(
    { length: firstWeekday + daysInMonth },
    (_, index) => {
      if (index < firstWeekday) return null;
      const day = index - firstWeekday + 1;
      const date = new Date(year, month, day);
      const key = getLocalDateKey(date);
      return {
        day,
        key,
        seconds: dailyStudySeconds[key] || 0,
        lessons: (completedLessonIdsByDate[key] || []).length,
      };
    },
  );
  const selectedSeconds = dailyStudySeconds[selectedDate] || 0;
  const selectedLessons = (completedLessonIdsByDate[selectedDate] || []).length;
  const selectedSessions = studySessionsByDate[selectedDate] || 0;
  const recentActivity = Object.keys(dailyStudySeconds)
    .filter((key) => dailyStudySeconds[key] > 0)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 5);

  const panelStyle = {
    background: "#111827",
    border: "1px solid rgba(148, 163, 184, 0.14)",
    borderRadius: 12,
    color: "#f8fafc",
  };
  const mutedStyle = { color: "#94a3b8" };
  const buttonStyle = {
    border: "1px solid rgba(148, 163, 184, 0.18)",
    background: "#161f30",
    color: "#e2e8f0",
    borderRadius: 8,
    padding: "7px 9px",
    cursor: "pointer",
  };

  function saveGoals() {
    const hours = Math.max(0, Math.min(24, Number(goalHours) || 0));
    const minutes = Math.max(0, Math.min(59, Number(goalMinutes) || 0));
    const lessons = Math.max(1, Math.min(100, Number(goalLessons) || 1));
    setDailyGoals({
      studyMinutes: Math.min(1440, hours * 60 + minutes),
      lessons,
    });
    setShowGoalEditor(false);
  }

  return (
    <div className="dashboard" style={{ color: "#f8fafc" }}>
      <header className="dashboard-header" style={{ marginBottom: 22 }}>
        <div>
          <p className="eyebrow">YOUR LEARNING ANALYTICS</p>
          <h1>Progress Overview</h1>
          <p className="subtitle">
            Your learning consistency, goals and activity.
          </p>
        </div>
        <button
          className="add-course-btn"
          onClick={() => setShowGoalEditor(true)}
        >
          <Pencil size={16} /> Edit Goals
        </button>
      </header>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.6fr) minmax(280px, 1fr)",
          gap: 16,
          alignItems: "stretch",
        }}
      >
        <section style={{ ...panelStyle, padding: 20 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <h2 style={{ margin: 0, fontSize: 18 }}>Today's Progress</h2>
            <span style={{ ...mutedStyle, fontSize: 12 }}>Daily goals</span>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(120px, .8fr) minmax(180px, 1.2fr)",
              gap: 20,
              alignItems: "center",
              marginTop: 18,
            }}
          >
            <div style={{ display: "grid", justifyItems: "center", gap: 8 }}>
              <div
                style={{
                  width: 116,
                  height: 116,
                  borderRadius: "50%",
                  background: `conic-gradient(#16c79a ${timeProgress}%, #283246 ${timeProgress}% 100%)`,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <div
                  style={{
                    width: 94,
                    height: 94,
                    borderRadius: "50%",
                    background: "#101522",
                    display: "grid",
                    placeItems: "center",
                    textAlign: "center",
                  }}
                >
                  <strong style={{ fontSize: 20 }}>
                    {formatDuration(todaySeconds)}
                  </strong>
                </div>
              </div>
              <span style={{ ...mutedStyle, fontSize: 12 }}>
                {Math.round(timeProgress)}% of{" "}
                {formatDuration(studyTargetSeconds)} goal
              </span>
            </div>
            <div
              style={{
                background: "#0c111d",
                border: "1px solid #293349",
                borderRadius: 15,
                padding: 16,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <Target size={18} color="#16c79a" />
                <strong style={{ fontSize: 20 }}>
                  {todayLessons}/{dailyGoals.lessons}
                </strong>
                <span style={{ ...mutedStyle, fontSize: 12 }}>
                  lessons completed
                </span>
              </div>
              <div
                style={{
                  height: 8,
                  background: "#283246",
                  borderRadius: 20,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${lessonProgress}%`,
                    height: "100%",
                    background: "#8b5cf6",
                    borderRadius: 20,
                  }}
                />
              </div>
              <p style={{ ...mutedStyle, fontSize: 12, margin: "10px 0 0" }}>
                {todayLessons >= dailyGoals.lessons
                  ? "Daily lesson goal reached!"
                  : `${dailyGoals.lessons - todayLessons} more lesson(s) to reach your goal`}
              </p>
            </div>
          </div>
        </section>

        <section style={{ ...panelStyle, padding: 18 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
            }}
          >
            <h2 style={{ margin: 0, fontSize: 18 }}>Monthly Overview</h2>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                aria-label="Previous month"
                style={buttonStyle}
                onClick={() => setVisibleMonth(new Date(year, month - 1, 1))}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                aria-label="Next month"
                style={buttonStyle}
                onClick={() => setVisibleMonth(new Date(year, month + 1, 1))}
                disabled={
                  year === new Date().getFullYear() &&
                  month === new Date().getMonth()
                }
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
          <h3
            style={{
              fontSize: 13,
              fontWeight: 600,
              margin: "14px 0 10px",
              color: "#cbd5e1",
            }}
          >
            {visibleMonth.toLocaleDateString(undefined, {
              month: "long",
              year: "numeric",
            })}
          </h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
              gap: 5,
              textAlign: "center",
            }}
          >
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
              <span
                key={day}
                style={{ ...mutedStyle, fontSize: 10, paddingBottom: 4 }}
              >
                {day}
              </span>
            ))}
            {monthDays.map((item, index) =>
              item ? (
                <button
                  key={item.key}
                  title={`${item.key}: ${formatDuration(item.seconds)}, ${item.lessons} lessons`}
                  onClick={() => setSelectedDate(item.key)}
                  style={{
                    minWidth: 0,
                    aspectRatio: "1",
                    padding: 0,
                    borderRadius: 6,
                    border:
                      selectedDate === item.key
                        ? "1px solid #a78bfa"
                        : "1px solid transparent",
                    color: item.seconds > 0 ? "#fff" : "#a1aabd",
                    background:
                      item.seconds > 0
                        ? `rgba(124, 91, 220, ${Math.min(0.95, 0.22 + (item.seconds / Math.max(studyTargetSeconds, 3600)) * 0.65)})`
                        : "#182132",
                    cursor: "pointer",
                    fontSize: 11,
                  }}
                >
                  {item.day}
                </button>
              ) : (
                <span key={`blank-${index}`} />
              ),
            )}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: 12,
              fontSize: 10,
              ...mutedStyle,
            }}
          >
            <span>Less activity</span>
            <span>More activity ▪ ▪ ▪</span>
          </div>
          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 12,
              background: "#0c111d",
              border: "1px solid #293349",
            }}
          >
            <span
              style={{
                ...mutedStyle,
                fontSize: 10,
                textTransform: "uppercase",
              }}
            >
              Selected day
            </span>
            <strong style={{ display: "block", margin: "4px 0 10px" }}>
              {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
                undefined,
                { day: "numeric", month: "long", year: "numeric" },
              )}
            </strong>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "8px 0",
                borderTop: "1px solid #263044",
                fontSize: 12,
              }}
            >
              <span style={mutedStyle}>Total study time</span>
              <strong>{formatDuration(selectedSeconds)}</strong>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "8px 0",
                borderTop: "1px solid #263044",
                fontSize: 12,
              }}
            >
              <span style={mutedStyle}>Lessons completed</span>
              <strong>{selectedLessons}</strong>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "8px 0",
                borderTop: "1px solid #263044",
                fontSize: 12,
              }}
            >
              <span style={mutedStyle}>Study sessions</span>
              <strong>{selectedSessions}</strong>
            </div>
          </div>
        </section>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
          gap: 12,
          margin: "16px 0",
        }}
      >
        {[
          {
            label: "TOTAL HOURS",
            value: formatDuration(totalStudySeconds),
            icon: <Clock size={17} />,
            color: "#8b5cf6",
          },
          {
            label: "SESSIONS",
            value: totalSessions,
            icon: <Target size={17} />,
            color: "#ec4899",
          },
          {
            label: "AVG. DAILY",
            value: formatDuration(averageSeconds),
            icon: <ChartNoAxesCombined size={17} />,
            color: "#16c79a",
          },
          {
            label: "STREAK",
            value: `${streak}d`,
            icon: <Flame size={17} />,
            color: "#f59e0b",
          },
        ].map((stat) => (
          <div key={stat.label} style={{ ...panelStyle, padding: "16px 18px" }}>
            <span
              style={{
                display: "inline-grid",
                placeItems: "center",
                width: 30,
                height: 30,
                borderRadius: 10,
                background: `${stat.color}22`,
                color: stat.color,
              }}
            >
              {stat.icon}
            </span>
            <strong style={{ display: "block", fontSize: 23, marginTop: 8 }}>
              {stat.value}
            </strong>
            <span style={{ ...mutedStyle, fontSize: 10, letterSpacing: 1 }}>
              {stat.label}
            </span>
          </div>
        ))}
      </div>

      <section style={{ ...panelStyle, padding: 18 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18 }}>Recent Activity</h2>
          <CalendarDays size={18} color="#8792a7" />
        </div>
        {recentActivity.length ? (
          recentActivity.map((key) => (
            <div
              key={key}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                padding: "11px 0",
                borderTop: "1px solid #263044",
                fontSize: 13,
              }}
            >
              <span>
                <span style={{ color: "#16c79a", marginRight: 9 }}>●</span>
                {new Date(`${key}T00:00:00`).toLocaleDateString(undefined, {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
              </span>
              <span style={{ color: "#cbd5e1" }}>
                {formatDuration(dailyStudySeconds[key])} ·{" "}
                {(completedLessonIdsByDate[key] || []).length} lessons
              </span>
            </div>
          ))
        ) : (
          <p style={{ ...mutedStyle, fontSize: 13 }}>
            Your study activity will appear here as you use the stopwatch.
          </p>
        )}
      </section>

      {showGoalEditor && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 420 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h2 style={{ margin: 0 }}>Customize Daily Goals</h2>
              <button
                style={buttonStyle}
                onClick={() => setShowGoalEditor(false)}
                aria-label="Close"
              >
                <X size={17} />
              </button>
            </div>
            <p>Choose your own daily study-time and lesson targets.</p>
            <label
              style={{
                display: "block",
                margin: "14px 0 6px",
                fontWeight: 600,
              }}
            >
              Study time goal
            </label>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
              }}
            >
              <input
                type="number"
                min="0"
                max="24"
                value={goalHours}
                onChange={(event) => setGoalHours(event.target.value)}
                placeholder="Hours"
              />
              <input
                type="number"
                min="0"
                max="59"
                value={goalMinutes}
                onChange={(event) => setGoalMinutes(event.target.value)}
                placeholder="Minutes"
              />
            </div>
            <label
              style={{
                display: "block",
                margin: "14px 0 6px",
                fontWeight: 600,
              }}
            >
              Lessons per day
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={goalLessons}
              onChange={(event) => setGoalLessons(event.target.value)}
            />
            <div className="modal-actions">
              <button
                className="cancel-btn"
                onClick={() => setShowGoalEditor(false)}
              >
                Cancel
              </button>
              <button className="add-course-btn" onClick={saveGoals}>
                <Check size={16} /> Save Goals
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- SETTINGS ----------------

function SettingsPage() {
  return (
    <div className="dashboard">
      <p className="eyebrow">PREFERENCES</p>
      <h1>Settings</h1>
      <p className="subtitle">Manage your FocusLearn workspace preferences.</p>
      <div className="settings-card">
        FocusLearn settings will be available here.
      </div>
    </div>
  );
}

// ---------------- APP ----------------

function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (window.matchMedia("(max-width: 700px)").matches) return false;
    return localStorage.getItem("focuslearn-sidebar-open") !== "false";
  });

  useEffect(() => {
    localStorage.setItem("focuslearn-sidebar-open", String(sidebarOpen));
  }, [sidebarOpen]);

  const [elapsedSeconds, setElapsedSeconds] = useState(() => {
    const savedTime = localStorage.getItem("focuslearn-stopwatch");
    return savedTime ? Number(savedTime) : 0;
  });
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [dailyGoals, setDailyGoals] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("focuslearn-daily-goals")) || {
          studyMinutes: 120,
          lessons: 3,
        }
      );
    } catch {
      return { studyMinutes: 120, lessons: 3 };
    }
  });
  const [completedLessonIdsByDate, setCompletedLessonIdsByDate] = useState(
    () => {
      try {
        return (
          JSON.parse(
            localStorage.getItem("focuslearn-completed-lessons-by-date"),
          ) || {}
        );
      } catch {
        return {};
      }
    },
  );
  const [studySessionsByDate, setStudySessionsByDate] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("focuslearn-study-sessions-by-date")) ||
        {}
      );
    } catch {
      return {};
    }
  });
  const [dailyStudySeconds, setDailyStudySeconds] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("focuslearn-daily-study-time")) || {}
      );
    } catch {
      return {};
    }
  });

  function recordLessonCompletion(lessonId) {
    const todayKey = getLocalDateKey(new Date());
    setCompletedLessonIdsByDate((previous) => {
      const existing = previous[todayKey] || [];
      if (existing.includes(lessonId)) return previous;
      return { ...previous, [todayKey]: [...existing, lessonId] };
    });
  }

  function recordStudySession() {
    const todayKey = getLocalDateKey(new Date());
    setStudySessionsByDate((previous) => ({
      ...previous,
      [todayKey]: (previous[todayKey] || 0) + 1,
    }));
  }

  useEffect(() => {
    localStorage.setItem("focuslearn-daily-goals", JSON.stringify(dailyGoals));
  }, [dailyGoals]);

  useEffect(() => {
    localStorage.setItem(
      "focuslearn-completed-lessons-by-date",
      JSON.stringify(completedLessonIdsByDate),
    );
  }, [completedLessonIdsByDate]);

  useEffect(() => {
    localStorage.setItem(
      "focuslearn-study-sessions-by-date",
      JSON.stringify(studySessionsByDate),
    );
  }, [studySessionsByDate]);

  useEffect(() => {
    if (!stopwatchRunning) return;

    const interval = setInterval(() => {
      setElapsedSeconds((previous) => previous + 1);

      const todayKey = getLocalDateKey(new Date());
      setDailyStudySeconds((previous) => ({
        ...previous,
        [todayKey]: (previous[todayKey] || 0) + 1,
      }));
    }, 1000);

    return () => clearInterval(interval);
  }, [stopwatchRunning]);

  useEffect(() => {
    localStorage.setItem("focuslearn-stopwatch", String(elapsedSeconds));
  }, [elapsedSeconds]);

  useEffect(() => {
    localStorage.setItem(
      "focuslearn-daily-study-time",
      JSON.stringify(dailyStudySeconds),
    );
  }, [dailyStudySeconds]);

  return (
    <>
      <div className={`app-layout ${sidebarOpen ? "" : "sidebar-closed"}`}>
        <Sidebar
          onClose={() => setSidebarOpen(false)}
          onNavigate={() => {
            if (window.matchMedia("(max-width: 700px)").matches) setSidebarOpen(false);
          }}
        />
        {!sidebarOpen && (
          <button
            type="button"
            className="sidebar-toggle sidebar-open-button"
            onClick={() => setSidebarOpen(true)}
            title="Open sidebar"
            aria-label="Open sidebar"
          >
            <PanelLeftOpen size={18} />
          </button>
        )}

        <main className="main-content">
          <Routes>
            <Route
              path="/"
              element={
                <Dashboard
                  totalStudySeconds={Object.values(dailyStudySeconds).reduce(
                    (total, seconds) => total + (Number(seconds) || 0),
                    0,
                  )}
                  dailyStudySeconds={dailyStudySeconds}
                />
              }
            />
            <Route path="/courses" element={<Courses />} />
            <Route
              path="/progress"
              element={
                <Progress
                  dailyStudySeconds={dailyStudySeconds}
                  completedLessonIdsByDate={completedLessonIdsByDate}
                  studySessionsByDate={studySessionsByDate}
                  dailyGoals={dailyGoals}
                  setDailyGoals={setDailyGoals}
                />
              }
            />
            <Route
              path="/study"
              element={
                <StudyRoom
                  elapsedSeconds={elapsedSeconds}
                  setElapsedSeconds={setElapsedSeconds}
                  stopwatchRunning={stopwatchRunning}
                  setStopwatchRunning={setStopwatchRunning}
                  recordLessonCompletion={recordLessonCompletion}
                  recordStudySession={recordStudySession}
                />
              }
            />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
      </div>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;