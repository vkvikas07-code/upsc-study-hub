
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

import { IonApp } from '@ionic/react';
import type { Session } from '@supabase/supabase-js';

import { Shell } from './components/Shell';
import { PrelimsTestSeries } from './components/PrelimsTestSeries';

import { HomePage } from './pages/HomePage';
import { LearnHubPage } from './pages/LearnHubPage';
import type { LearnMode } from './pages/LearnHubPage';

import { PracticePage } from './pages/PracticePage';
import { MainsPracticePage } from './pages/MainsPracticePage';
import { CurrentPage } from './pages/CurrentPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';
import { AccountPage } from './pages/AccountPage';
import { VisitorPreviewPage } from './pages/VisitorPreviewPage';

import {
  SeriousLearnerActivationPage
} from './pages/SeriousLearnerActivationPage';

import { initialCurrentAffairs } from './data/mock';
import { supabase } from './lib/supabase';

import type {
  CurrentAffair,
  DailyTask,
  NavKey
} from './types';


/* APPLICATION TYPES */

type PracticeMode =
  | 'prelims'
  | 'tests'
  | 'mains';

type UserRole =
  | 'student'
  | 'editor'
  | 'admin';

type LearnerStatus =
  | 'basic'
  | 'serious';

type AccessPlan =
  | 'preview'
  | 'free_full'
  | 'paid_full'
  | 'scholarship';

type UserProfile = {
  displayName: string;
  role: UserRole;
  learnerStatus: LearnerStatus;
  accessPlan: AccessPlan;
};


/* DEFAULT DAILY TASKS */

const defaultTasks: DailyTask[] = [
  {
    id: 'ca',
    label: 'Read today’s current affairs brief',
    done: false
  },
  {
    id: 'mcq',
    label: 'Attempt at least 10 MCQs',
    done: false
  },
  {
    id: 'rev',
    label: 'Revise one saved topic',
    done: false
  }
];


/* LOCAL DATE */

function getLocalDateKey() {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(
    now.getMonth() + 1
  ).padStart(2, '0');

  const day = String(
    now.getDate()
  ).padStart(2, '0');

  return `${year}-${month}-${day}`;
}


/* DAILY TASK STORAGE */

function getTaskStorageKey(day: string) {
  return `upsc_tasks_${day}`;
}


function loadTasksForDay(
  day: string
): DailyTask[] {
  try {
    const stored = localStorage.getItem(
      getTaskStorageKey(day)
    );

    if (!stored) {
      return defaultTasks.map(task => ({
        ...task
      }));
    }

    const parsed = JSON.parse(stored);

    if (!Array.isArray(parsed)) {
      return defaultTasks.map(task => ({
        ...task
      }));
    }

    return defaultTasks.map(defaultTask => {
      const storedTask = parsed.find(
        item =>
          item &&
          item.id === defaultTask.id
      );

      return {
        ...defaultTask,
        done: storedTask?.done === true
      };
    });

  } catch {
    return defaultTasks.map(task => ({
      ...task
    }));
  }
}


function saveLocalTasks(
  day: string,
  tasks: DailyTask[]
) {
  try {
    localStorage.setItem(
      getTaskStorageKey(day),
      JSON.stringify(tasks)
    );
  } catch {
    // Local storage may be unavailable.
  }
}


/* ACCOUNT HELPERS */

function normalizeRole(
  value: unknown
): UserRole {
  if (
    value === 'admin' ||
    value === 'editor'
  ) {
    return value;
  }

  return 'student';
}


function normalizeLearnerStatus(
  value: unknown
): LearnerStatus {
  return value === 'serious'
    ? 'serious'
    : 'basic';
}


function normalizeAccessPlan(
  value: unknown
): AccessPlan {
  if (
    value === 'free_full' ||
    value === 'paid_full' ||
    value === 'scholarship'
  ) {
    return value;
  }

  return 'preview';
}


function getFallbackName(
  session: Session
) {
  const metadataName =
    session.user.user_metadata?.display_name;

  if (
    typeof metadataName === 'string' &&
    metadataName.trim()
  ) {
    return metadataName.trim();
  }

  const email =
    session.user.email || '';

  return email.split('@')[0] || 'Aspirant';
}


/* LOADING CARD */

function LoadingCard({
  text
}: {
  text: string;
}) {
  return (
    <div className="page-wrap">
      <section
        className="panel"
        style={{
          marginTop: '20px'
        }}
      >
        <h2>{text}</h2>
      </section>
    </div>
  );
}


/* ACCOUNT STATUS */

function AccountStatusCard({
  session,
  profile,
  onSignOut
}: {
  session: Session;
  profile: UserProfile;
  onSignOut: () => void;
}) {
  return (
    <div
      className="page-wrap"
      style={{
        paddingBottom: 0
      }}
    >
      <section
        className="panel"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap'
        }}
      >
        <div>
          <span className="eyebrow">
            SIGNED IN
          </span>

          <h3
            style={{
              marginBottom: '4px'
            }}
          >
            {profile.displayName}
          </h3>

          <p style={{ margin: 0 }}>
            {session.user.email || 'Account'}
            {' · '}
            {profile.role}
          </p>
        </div>

        <button
          type="button"
          className="secondary-btn"
          onClick={onSignOut}
        >
          Sign Out
        </button>
      </section>
    </div>
  );
}


/* ACCESS DENIED */

function AccessDenied({
  onBack
}: {
  onBack: () => void;
}) {
  return (
    <div className="page-wrap">
      <section
        className="panel"
        style={{
          maxWidth: '680px',
          margin: '20px auto 0'
        }}
      >
        <span className="eyebrow">
          PROTECTED AREA
        </span>

        <h2>
          Editor access required
        </h2>

        <p>
          Admin Studio is available only to
          approved editor or admin accounts.
        </p>

        <button
          type="button"
          className="primary-btn"
          onClick={onBack}
        >
          Return to My Study
        </button>
      </section>
    </div>
  );
}


/* PRACTICE BUTTON STYLE */

const practiceButtonStyle: CSSProperties = {
  width: '100%',
  minWidth: 0,
  minHeight: '52px',
  whiteSpace: 'normal',
  textAlign: 'center',
  lineHeight: 1.2,
  padding: '9px 5px',
  fontSize: 'clamp(0.68rem, 2.6vw, 0.8rem)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  overflowWrap: 'anywhere'
};


/* MAIN APPLICATION */

export default function SecureApp() {

  /* MAIN NAVIGATION */

  const [active, setActive] =
    useState<NavKey>('home');


  /* LEARN */

  const [learnSubject, setLearnSubject] =
    useState<string | null>(null);

  const [learnMode, setLearnMode] =
    useState<LearnMode>('syllabus');


  /* PRACTICE */

  const [practiceMode, setPracticeMode] =
    useState<PracticeMode>('prelims');


  /* DAILY TASKS */

  const [taskDay, setTaskDay] =
    useState(getLocalDateKey);

  const [tasks, setTasksState] =
    useState<DailyTask[]>(
      () => loadTasksForDay(getLocalDateKey())
    );


  /* CURRENT AFFAIRS */

  const [articles, setArticles] =
    useState<CurrentAffair[]>(
      () => supabase ? [] : initialCurrentAffairs
    );


  /* ACCOUNT */

  const [session, setSession] =
    useState<Session | null>(null);

  const [profile, setProfile] =
    useState<UserProfile | null>(null);

  const [profileUserId, setProfileUserId] =
    useState<string | null>(null);

  const [authReady, setAuthReady] =
    useState(!supabase);

  const [
    visitorAccountOpen,
    setVisitorAccountOpen
  ] = useState(false);


  /* ROLE-BASED ADMIN ACCESS */

  const isEditor = Boolean(
    authReady &&
    session &&
    profile &&
    profileUserId === session.user.id &&
    (
      profile.role === 'editor' ||
      profile.role === 'admin'
    )
  );


  /* DAILY TASK SAVE */

  function setTasks(next: DailyTask[]) {
    setTasksState(next);

    saveLocalTasks(taskDay, next);

    const client = supabase;
    const userId = session?.user.id;

    if (!client || !userId) {
      return;
    }

    const rows = next.map(task => ({
      user_id: userId,
      task_date: taskDay,
      task_id: task.id,
      done: task.done,
      updated_at: new Date().toISOString()
    }));

    void client
      .from('daily_task_progress')
      .upsert(rows, {
        onConflict: 'user_id,task_date,task_id'
      })
      .then(({ error }) => {
        if (error) {
          console.error(
            'Unable to sync daily tasks:',
            error
          );
        }
      });
  }


  /* CURRENT AFFAIR LOCAL UPDATE */

  function publish(item: CurrentAffair) {
    if (!isEditor) {
      return;
    }

    setArticles(current => {
      const alreadyExists = current.some(
        article => article.id === item.id
      );

      if (alreadyExists) {
        return current.map(
          article =>
            article.id === item.id
              ? item
              : article
        );
      }

      return [
        item,
        ...current
      ];
    });
  }


  /* LOAD CURRENT AFFAIRS */

  async function loadCurrentAffairs() {
    const client = supabase;

    if (!client) {
      return;
    }

    const { data, error } = await client
      .from('current_affairs')
      .select(`
        id,
        title,
        source,
        source_url,
        subject,
        summary,
        tags,
        prelims,
        mains,
        monthly_selected,
        yearly_selected,
        published_at,
        status
      `)
      .eq('status', 'published')
      .order('published_at', {
        ascending: false
      });

    if (error) {
      console.error(
        'Unable to load current affairs:',
        error
      );

      return;
    }

    const nextArticles: CurrentAffair[] =
      (data || []).map(item => ({
        id: item.id,

        title: item.title,

        source: item.source,

        sourceUrl: item.source_url,

        subject: item.subject,

        summary: item.summary,

        tags: item.tags || [],

        prelims: item.prelims,

        mains: item.mains,

        monthlySelected:
          item.monthly_selected === true,

        yearlySelected:
          item.yearly_selected === true,

        publishedAt: item.published_at
          ? new Date(
              item.published_at
            ).toLocaleDateString(
              'en-IN',
              {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
              }
            )
          : '',

        publishedAtIso:
          item.published_at || null
      }));

    setArticles(nextArticles);
  }


  /* OPEN LEARN */

  function openLearn(
    subject: string | null = null,
    mode: LearnMode = 'syllabus'
  ) {
    setLearnSubject(subject);
    setLearnMode(mode);
    setActive('learn');
  }


  /* PROTECTED MAIN NAVIGATION */

  function navigateMain(next: NavKey) {

    // Only approved editors and admins
    // may navigate to Admin Studio.

    if (
      next === 'admin' &&
      !isEditor
    ) {
      return;
    }

    if (next === 'learn') {
      setLearnSubject(null);
      setLearnMode('syllabus');
    }

    setActive(next);
  }


  /* OPEN PRELIMS */

  function openPrelimsPractice() {
    setPracticeMode('prelims');
    setActive('practice');
  }


  /* SIGN OUT */

  async function signOut() {
    if (supabase) {
      const { error } =
        await supabase.auth.signOut();

      if (error) {
        console.error(
          'Unable to sign out:',
          error
        );

        return;
      }
    }

    setSession(null);
    setProfile(null);
    setProfileUserId(null);
    setActive('home');
    setVisitorAccountOpen(false);

    if (supabase) {
      setArticles([]);
    }
  }


  /* AUTHENTICATION */

  useEffect(() => {
    const client = supabase;

    if (!client) {
      setAuthReady(true);
      return;
    }

    const safeClient = client;

    let mounted = true;
    let requestVersion = 0;

    let pendingTimer:
      number | undefined;

   let receivedAuthEvent = false;

let currentUserId: string | null = null;


    function scheduleAccountLoad(
      nextSession: Session | null
    ) {
      if (!mounted) {
        return;
      }

    const nextUserId =
  nextSession?.user.id ?? null;

// Preserve the current study page when
// the same user's session is refreshed.

if (
  nextSession &&
  currentUserId === nextUserId
) {
  setSession(nextSession);
  return;
}

// Reset permissions only when the
// authenticated account changes.

currentUserId = nextUserId;

const version = ++requestVersion;

      if (pendingTimer !== undefined) {
        window.clearTimeout(pendingTimer);
      }

      // Clear previous permissions before
      // loading the current account.

      setSession(nextSession);
      setProfile(null);
      setProfileUserId(null);

      if (!nextSession) {
        setAuthReady(true);
        setActive('home');
        setArticles([]);
        return;
      }

      setAuthReady(false);

      // Run database requests outside the
      // authentication event callback.

      pendingTimer = window.setTimeout(
        () => {
          void loadAccount(
            nextSession,
            version
          );
        },
        0
      );
    }


    async function loadAccount(
      nextSession: Session,
      version: number
    ) {
      try {
        const { data, error } =
          await safeClient
            .from('profiles')
            .select(`
              display_name,
              role,
              learner_status,
              access_plan
            `)
            .eq(
              'id',
              nextSession.user.id
            )
            .maybeSingle();

        if (
          !mounted ||
          version !== requestVersion
        ) {
          return;
        }

        if (error) {
          console.error(
            'Unable to load profile:',
            error
          );
        }

        const accountData =
          error ? null : data;

        setProfile({
          displayName:
            typeof accountData?.display_name ===
              'string' &&
            accountData.display_name.trim()
              ? accountData.display_name.trim()
              : getFallbackName(nextSession),

          role:
            normalizeRole(accountData?.role),

          learnerStatus:
            normalizeLearnerStatus(
              accountData?.learner_status
            ),

          accessPlan:
            normalizeAccessPlan(
              accountData?.access_plan
            )
        });

        setProfileUserId(
          nextSession.user.id
        );

        setAuthReady(true);

      } catch (error) {
        if (
          !mounted ||
          version !== requestVersion
        ) {
          return;
        }

        console.error(
          'Account loading failed:',
          error
        );

        // Fail closed: never grant editor
        // access when account loading fails.

        setProfile({
          displayName:
            getFallbackName(nextSession),

          role: 'student',

          learnerStatus: 'basic',

          accessPlan: 'preview'
        });

        setProfileUserId(
          nextSession.user.id
        );

        setAuthReady(true);
      }
    }


    const {
      data: authListener
    } = safeClient.auth.onAuthStateChange(
      (_event, nextSession) => {
        receivedAuthEvent = true;

        scheduleAccountLoad(nextSession);
      }
    );


    void safeClient.auth
      .getSession()
      .then(({ data, error }) => {
        if (
          !mounted ||
          receivedAuthEvent
        ) {
          return;
        }

        if (error) {
          console.error(
            'Unable to restore session:',
            error
          );

          scheduleAccountLoad(null);
          return;
        }

        scheduleAccountLoad(data.session);
      })
      .catch(error => {
        if (
          !mounted ||
          receivedAuthEvent
        ) {
          return;
        }

        console.error(
          'Session loading failed:',
          error
        );

        scheduleAccountLoad(null);
      });


    return () => {
      mounted = false;
      requestVersion++;

      if (pendingTimer !== undefined) {
        window.clearTimeout(pendingTimer);
      }

      authListener.subscription.unsubscribe();
    };

  }, []);


  /* DAILY TASK CLOUD LOAD */

  useEffect(() => {
    const client = supabase;
    const userId = session?.user.id;

    if (!client || !userId) {
      setTasksState(
        loadTasksForDay(taskDay)
      );

      return;
    }

    const safeClient = client;
    const safeUserId = userId;

    let cancelled = false;


    async function loadDailyTasksFromCloud() {
      const localTasks =
        loadTasksForDay(taskDay);

      const { data, error } =
        await safeClient
          .from('daily_task_progress')
          .select('task_id, done')
          .eq('user_id', safeUserId)
          .eq('task_date', taskDay);

      if (cancelled) {
        return;
      }

      if (error) {
        console.error(
          'Unable to load cloud daily tasks:',
          error
        );

        setTasksState(localTasks);
        return;
      }

      if (data && data.length > 0) {
        const cloudTasks =
          defaultTasks.map(defaultTask => {
            const cloudTask = data.find(
              item =>
                item.task_id === defaultTask.id
            );

            return {
              ...defaultTask,
              done: cloudTask?.done === true
            };
          });

        setTasksState(cloudTasks);

        saveLocalTasks(
          taskDay,
          cloudTasks
        );

        return;
      }

      setTasksState(localTasks);

      const rows = localTasks.map(task => ({
        user_id: safeUserId,
        task_date: taskDay,
        task_id: task.id,
        done: task.done,
        updated_at: new Date().toISOString()
      }));

      const { error: seedError } =
        await safeClient
          .from('daily_task_progress')
          .upsert(rows, {
            onConflict:
              'user_id,task_date,task_id'
          });

      if (seedError) {
        console.error(
          'Unable to create cloud daily tasks:',
          seedError
        );
      }
    }


    void loadDailyTasksFromCloud();

    return () => {
      cancelled = true;
    };

  }, [
    session?.user.id,
    taskDay
  ]);


  /* DAILY DATE CHANGE */

  useEffect(() => {
    const timer = window.setInterval(
      () => {
        const currentDay = getLocalDateKey();

        if (currentDay !== taskDay) {
          setTaskDay(currentDay);

          setTasksState(
            loadTasksForDay(currentDay)
          );
        }
      },
      60_000
    );

    return () => {
      window.clearInterval(timer);
    };

  }, [taskDay]);


  /* FULL STUDY ACCESS */

  const hasFullStudyAccess = Boolean(
    authReady &&
    session &&
    profile &&
    profileUserId === session.user.id &&
    (
      isEditor ||
      (
        profile.learnerStatus === 'serious' &&
        (
          profile.accessPlan === 'free_full' ||
          profile.accessPlan === 'scholarship' ||
          profile.accessPlan === 'paid_full'
        )
      )
    )
  );


  /* LOAD CURRENT AFFAIRS AFTER AUTHORIZATION */

  useEffect(() => {
    if (
      session &&
      hasFullStudyAccess
    ) {
      void loadCurrentAffairs();
    }
  }, [
    session?.user.id,
    hasFullStudyAccess
  ]);


  /* REFRESH CURRENT AFFAIRS */

  useEffect(() => {
    if (
      active === 'current' &&
      hasFullStudyAccess
    ) {
      void loadCurrentAffairs();
    }
  }, [
    active,
    hasFullStudyAccess
  ]);


  /* SCROLL ON NAVIGATION */

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }, [active]);


  /* REVOKED ADMIN ACCESS */

  useEffect(() => {
    if (
      authReady &&
      active === 'admin' &&
      !isEditor
    ) {
      setActive('profile');
    }
  }, [
    active,
    authReady,
    isEditor
  ]);


  /* AUTHENTICATION LOADING */

  if (!authReady) {
    return (
      <IonApp>
        <LoadingCard
          text="Checking your account…"
        />
      </IonApp>
    );
  }


  /* SIGNED OUT VISITOR */

  if (!session) {
    return (
      <IonApp>
        {visitorAccountOpen ? (
          <AccountPage
            intent="study"
            onBack={() =>
              setVisitorAccountOpen(false)
            }
          />
        ) : (
          <VisitorPreviewPage
            onOpenAccount={() =>
              setVisitorAccountOpen(true)
            }
          />
        )}
      </IonApp>
    );
  }


  /* PROFILE LOADING */

  if (
    !profile ||
    profileUserId !== session.user.id
  ) {
    return (
      <IonApp>
        <LoadingCard
          text="Loading your study account…"
        />
      </IonApp>
    );
  }


  /* BASIC REGISTERED STUDENT */

  if (!hasFullStudyAccess) {
    return (
      <IonApp>
        <SeriousLearnerActivationPage
          displayName={profile.displayName}

          onActivated={() => {
            window.location.reload();
          }}

          onSignOut={signOut}
        />
      </IonApp>
    );
  }


  /* HOME */

  let content = (
    <HomePage
      tasks={tasks}

      setTasks={setTasks}

      onGoPractice={openPrelimsPractice}

      onGoLearn={openLearn}

      onGoCurrent={() =>
        navigateMain('current')
      }
    />
  );


  /* LEARN */

  if (active === 'learn') {
    content = (
      <LearnHubPage
        initialSubject={learnSubject}
        initialMode={learnMode}
      />
    );
  }


  /* PRACTICE */

  if (active === 'practice') {
    content = (
      <>
        <div className="page-wrap">
          <div
            className="filter-row"
            style={{
              paddingTop:
                'max(env(safe-area-inset-top, 0px), 32px)',

              paddingBottom: 0,

              display: 'grid',

              gridTemplateColumns:
                'repeat(3, minmax(0, 1fr))',

              gap: '8px',

              overflow: 'visible',

              width: '100%',

              maxWidth: '720px',

              margin: '0 auto'
            }}
          >

            {/* PRELIMS MCQ */}

            <button
              type="button"

              className={
                practiceMode === 'prelims'
                  ? 'filter active'
                  : 'filter'
              }

              style={practiceButtonStyle}

              onClick={() =>
                setPracticeMode('prelims')
              }
            >
              Prelims MCQ
            </button>


            {/* PRELIMS TEST SERIES */}

            <button
              type="button"

              className={
                practiceMode === 'tests'
                  ? 'filter active'
                  : 'filter'
              }

              style={practiceButtonStyle}

              onClick={() =>
                setPracticeMode('tests')
              }
            >
              Prelims Test Series
            </button>


            {/* MAINS ANSWER WRITING */}

            <button
              type="button"

              className={
                practiceMode === 'mains'
                  ? 'filter active'
                  : 'filter'
              }

              style={practiceButtonStyle}

              onClick={() =>
                setPracticeMode('mains')
              }
            >
              Mains Answer Writing
            </button>

          </div>
        </div>


        {/* ACTIVE PRACTICE MODULE */}

        {practiceMode === 'prelims' ? (
          <PracticePage />
        ) : practiceMode === 'tests' ? (
          <div className="page-wrap">
            <PrelimsTestSeries />
          </div>
        ) : (
          <MainsPracticePage />
        )}

      </>
    );
  }


  /* CURRENT AFFAIRS */

  if (active === 'current') {
    content = (
      <CurrentPage
        items={articles}
      />
    );
  }


  /* PROFILE / MY STUDY */

  if (active === 'profile') {
    content = (
      <>
        <AccountStatusCard
          session={session}

          profile={profile}

          onSignOut={() => {
            void signOut();
          }}
        />

        <ProfilePage
          canAccessAdmin={isEditor}

          onAdmin={() =>
            navigateMain('admin')
          }

          onOpenPractice={
            openPrelimsPractice
          }
        />

      </>
    );
  }


  /* PROTECTED ADMIN STUDIO */

  if (active === 'admin') {
    if (!isEditor) {
      content = (
        <AccessDenied
          onBack={() =>
            navigateMain('profile')
          }
        />
      );
    } else {
      content = (
        <AdminPage
          onPublish={item => {
            if (!isEditor) {
              return;
            }

            publish(item);

            navigateMain('current');
          }}
        />
      );
    }
  }


  /* APPLICATION SHELL */

  return (
    <IonApp>
      <Shell
        active={active}

        onNavigate={navigateMain}

        canAccessAdmin={isEditor}
      >
        {content}
      </Shell>
    </IonApp>
  );
}
