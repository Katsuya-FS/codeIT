import type { Role } from '../http/route';

const everyone: readonly Role[] = ['Student', 'Teacher', 'Admin', 'Super Admin'];
const learners: readonly Role[] = ['Student', 'Teacher'];
const administrators: readonly Role[] = ['Admin', 'Super Admin'];

type HelpTopic = {
  id: string;
  title: string;
  roles: readonly Role[];
  url: string;
  answer: string;
};

export const supportCatalog: readonly HelpTopic[] = [
  { id: 'accounts', title: 'Accounts and sign-in', roles: everyone, url: '/login',
    answer: 'Registering in CodeIT creates a Student account. Select Sign in and use the email and password you registered with. Contact your administrator if you cannot access your account.' },
  { id: 'appearance', title: 'Appearance settings', roles: everyone, url: '/',
    answer: 'Open the appearance control in the header and select Light, Dark, or System. System follows your device preference.' },
  { id: 'profile', title: 'Edit your profile', roles: learners, url: '/profile',
    answer: 'Open View and edit profile from the account menu to update your display name and About me. Select Save profile to apply your changes.' },
  { id: 'badges', title: 'Choose featured badges', roles: ['Student'], url: '/profile',
    answer: 'Open your profile and select Edit badges. Choose up to three earned badges, arrange them with the arrow buttons and select Save badges. Other signed-in users can see the badges you feature. Clear all and save to hide them.' },
  { id: 'tracks', title: 'Learning tracks and lessons', roles: learners, url: '/learning-paths',
    answer: 'Open Learning paths to search for a lesson or browse Java, Python, C# and general lessons. Choose a step or View all to read the guided lesson with examples and practice. If the lesson has an attachment, open its PDF from the lesson page.' },
  { id: 'progress', title: 'Lesson completion, points, and levels', roles: ['Student'], url: '/progress',
    answer: 'Select Mark lesson complete in the Practice step of the guided lesson. The quick checks are optional. First-time lesson, challenge, and quiz completions each award 5 points. My progress shows your lesson and challenge history. The dashboard shows your points and level.' },
  { id: 'weekly-practice', title: 'Weekly practice goal', roles: ['Student'], url: '/my-learning',
    answer: 'Practice on any three days from Monday through Sunday, Manila time. A new lesson completion, first passing challenge, or classroom quiz submission counts toward the day. Your dashboard shows the milestone when you reach three days and links to your next activity.' },
  { id: 'practice', title: 'Practice editor and language selection', roles: learners, url: '/challenges',
    answer: 'Open Practice, choose Java, Python, or C#, and select a challenge. The editor supports indentation, find and replace, line navigation, and code folding. Drafts stay in your browser tab. Use Reset to start over. Simulations use local scenarios and server checks.' },
  { id: 'practice-grading', title: 'Running code and submitting for grading', roles: learners, url: '/challenges',
    answer: 'Choose Run sample to compare expected and actual output or Interactive run to enter your own values. Submit solution checks the sample and any hidden tests. Open View detailed assessment after submission for scores. All tests must pass to earn 5 EXP once. CodeIT uses learning subsets of Java, Python, and C#, so some language features are unavailable. Running and grading require a learner profile.' },
  { id: 'tutor', title: 'Coding Tutor and code quality reviews', roles: learners, url: '/challenges',
    answer: 'Choose Get a hint for a local suggestion. Asking a question or requesting a review sends your code to Gemini. After submitting, open Tutor and choose Review submitted code with Gemini for feedback on correctness, readability, maintainability, efficiency, and robustness. The weighted score is advisory. Automated tests determine completion.' },
  { id: 'teacher-request', title: 'Request Teacher access', roles: ['Student'], url: '/profile',
    answer: 'Contact your administrator to request Teacher access for your CodeIT account. You can check your current role on your profile.' },
  { id: 'student-classroom', title: 'Join or leave a classroom', roles: ['Student'], url: '/classrooms',
    answer: 'Open Classroom, choose Join classroom, and enter the code from your teacher. Your teacher reviews the request. Once accepted, open the classroom for materials, challenges, and quizzes. Use the classroom’s leave option to leave.' },
  { id: 'student-quiz', title: 'Take a classroom quiz', roles: ['Student'], url: '/classrooms',
    answer: 'Open a classroom you belong to, select Quizzes, and open a quiz. Check the due date or timer before starting. Submit to view your score. You have one attempt per quiz.' },
  { id: 'leaderboard', title: 'Overall and classroom leaderboards', roles: learners, url: '/leaderboard',
    answer: 'Open Leaderboard to view overall standings. For a classroom leaderboard, open the leaderboard section in a classroom you have access to.' },
  { id: 'teacher-classroom', title: 'Create a classroom and manage join requests', roles: ['Teacher'], url: '/classrooms',
    answer: 'Open Classroom and choose Create classroom. Share its join code with students. Open People in a classroom you own to review and decide on pending join requests.' },
  { id: 'teacher-materials', title: 'Post classroom materials and assign challenges', roles: ['Teacher'], url: '/classrooms',
    answer: 'Open a classroom you own. Use Materials to post a PDF for its members, or Challenges to assign a published coding challenge.' },
  { id: 'teacher-quizzes', title: 'Create quizzes and see results', roles: ['Teacher'], url: '/classrooms',
    answer: 'Open Quizzes in a classroom you own. Add multiple-choice questions and mark the correct answers. You can set a due date or time limit. Open the quiz results to see submitted scores.' },
  { id: 'lesson-submission', title: 'Submit a PDF lesson for review', roles: ['Teacher', 'Super Admin'], url: '/upload-a-lesson',
    answer: 'Open Upload a lesson, select a published module, and provide a title, description, and PDF. Submit for review and check the submission list for its status.' },
  { id: 'account-management', title: 'Manage Student and Teacher accounts', roles: administrators, url: '/admin/accounts',
    answer: 'Open the administration dashboard and use account management to find Student and Teacher accounts. Use the account controls to change a role or activate or deactivate an account within your permissions.' },
  { id: 'approve-teachers', title: 'Review requests for Teacher access', roles: administrators, url: '/admin/role-requests',
    answer: 'Open Teacher requests in User management to review pending requests. Choose Approve or Reject and confirm.' },
  { id: 'admin-management', title: 'Manage Admin account status', roles: ['Super Admin'], url: '/admin/accounts',
    answer: 'Super Admins can view Admin accounts and activate or deactivate them in the administration dashboard. The Super Admin account is protected from dashboard role and status changes.' },
  { id: 'curriculum', title: 'Manage and publish curriculum', roles: ['Super Admin'], url: '/admin/lessons',
    answer: 'Open Lessons in the Super Admin dashboard to search or filter curriculum by status and language. Use the lesson controls to unpublish or republish an existing lesson. Modules and lesson versions can also be managed through the Super Admin curriculum API.' },
  { id: 'review-lessons', title: 'Review submitted PDF lessons', roles: ['Super Admin'], url: '/admin/submissions',
    answer: 'Open Lesson submissions under Curriculum. Review the proposed lesson and its PDF, then approve it for publication or reject it with a reason.' },
  { id: 'challenge-catalog', title: 'View the administration challenge catalog', roles: ['Super Admin'], url: '/admin/challenges',
    answer: 'Use the challenges area of the administration dashboard to search published challenges and filter them by language.' },
];
