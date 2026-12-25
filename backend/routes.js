const express = require('express');
const AuthenticationController = require('./controllers/AuthenticationController');
const AuthenticationControllerPolicy = require('./policies/AuthenticationControllerPolicy');
const PuzzleController = require('./controllers/PuzzleController');
const TutorialController = require('./controllers/TutorialController');
const StoryController = require('./controllers/StoryController');
const StoryPreviewController = require('./controllers/StoryPreviewController');
const BookletController = require('./controllers/BookletController');
const UserController = require('./controllers/UserController');
const CommentController = require('./controllers/CommentController');
const CommentUpvoteController = require('./controllers/CommentUpvoteController');
const isAuthenticated = require('./policies/isAuthenticated');
const isVerified = require('./policies/isVerified');
const RankingController = require('./controllers/RankingController');
const HomeController = require('./controllers/HomeController');
const rateLimit = require('./policies/rateLimit');
const AdminController = require('./controllers/AdminController');
const DraftController = require('./controllers/DraftController');
const UserAreaController = require('./controllers/UserAreaController');
const CreatorController = require('./controllers/CreatorController');
const AccountController = require('./controllers/AccountController');
const ProfileController = require('./controllers/ProfileController');
const ModerationController = require('./controllers/ModerationController');

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const loginLimiter = rateLimit({ windowMs: FIFTEEN_MINUTES, max: 10 });
// One budget per endpoint, so e.g. a few registrations from a shared IP do
// not block "forgot password" for everyone behind it.
const registerLimiter = rateLimit({ windowMs: FIFTEEN_MINUTES, max: 5 });
const forgotLimiter = rateLimit({ windowMs: FIFTEEN_MINUTES, max: 5 });
const resetLimiter = rateLimit({ windowMs: FIFTEEN_MINUTES, max: 5 });
const verifyLimiter = rateLimit({ windowMs: FIFTEEN_MINUTES, max: 10 });
// Each resend is an e-mail, so it gets its own small budget.
const resendLimiter = rateLimit({ windowMs: FIFTEEN_MINUTES, max: 3 });
const deleteAccountLimiter = rateLimit({ windowMs: FIFTEEN_MINUTES, max: 5 });
// Password and e-mail changes check the current password.
const accountLimiter = rateLimit({ windowMs: FIFTEEN_MINUTES, max: 10 });
// The check endpoint answers "is this grid correct?", so it is limited to
// keep it from being used to brute-force small puzzles.
const checkLimiter = rateLimit({ windowMs: 60 * 1000, max: 30 });
// "Tipp" and "Prüfen" for linelogs and logicals run a solver on the server
// and reveal parts of the solution, so they get their own small budget.
const assistLimiter = rateLimit({ windowMs: 60 * 1000, max: 20 });
// The boards save at most every few seconds; this only stops runaway clients.
// Story riddles: picture clicks (spot) each ask the server.
const storyLimiter = rateLimit({ windowMs: 60 * 1000, max: 120 });
const progressLimiter = rateLimit({ windowMs: 60 * 1000, max: 120 });
// Editors autosave drafts a few seconds after each change.
const draftLimiter = rateLimit({ windowMs: 60 * 1000, max: 60 });
// Following is a click; reports reach the Admins.
const followLimiter = rateLimit({ windowMs: 60 * 1000, max: 30 });
const reportLimiter = rateLimit({ windowMs: FIFTEEN_MINUTES, max: 5 });

module.exports = () => {
  const router = express.Router();

  router.post('/register',
    registerLimiter,
    AuthenticationControllerPolicy.register,
    AuthenticationController.register);
  router.post('/login',
    loginLimiter,
    AuthenticationController.login);
  router.post('/forgot',
    forgotLimiter,
    AuthenticationController.forgot);
  router.post('/reset/:token',
    resetLimiter,
    AuthenticationControllerPolicy.reset,
    AuthenticationController.reset);

  // E-mail verification. "resend" is registered before ":token".
  router.post('/verify/resend',
    resendLimiter,
    isAuthenticated,
    AuthenticationController.resendVerification);
  router.post('/verify/:token',
    verifyLimiter,
    AuthenticationController.verifyEmail);

  // Admin diagnostics: sends a test e-mail and returns the SMTP result.
  router.post('/admin/test-mail',
    isAuthenticated,
    AdminController.testMail);
  // Admin diagnostics: tail of the server log file (utils/logger.js).
  router.get('/admin/logs',
    isAuthenticated,
    AdminController.logs);
  // Review queue: new puzzles by creators wait here until an Admin
  // publishes or rejects them (utils/puzzleStatus.js).
  router.get('/admin/review',
    isAuthenticated,
    AdminController.reviewQueue);
  router.get('/admin/reports',
    isAuthenticated,
    AdminController.reports);
  router.post('/admin/reports/:reportId/handled',
    isAuthenticated,
    AdminController.handleReport);
  router.post('/admin/puzzles/:puzzleId/review',
    isAuthenticated,
    AdminController.review);
  // Test version of the story case, Admins only. The pages check the pass
  // that the POST hands out (controllers/StoryPreviewController.js).
  router.post('/admin/story-preview',
    isAuthenticated,
    StoryPreviewController.open);
  router.get('/admin/story-preview/:file',
    StoryPreviewController.page);
  // Moderation toolkit (controllers/ModerationController.js): comment
  // reports, held comments, user sanctions, word filter, audit log and the
  // review assistant.
  router.get('/admin/review/:puzzleId/assistant',
    isAuthenticated,
    ModerationController.assistant);
  router.get('/admin/comment-reports',
    isAuthenticated,
    ModerationController.commentReports);
  router.post('/admin/comment-reports/:reportId/handled',
    isAuthenticated,
    ModerationController.handleCommentReport);
  router.get('/admin/comments/held',
    isAuthenticated,
    ModerationController.heldComments);
  router.post('/admin/comments/:commentId/release',
    isAuthenticated,
    ModerationController.releaseComment);
  router.delete('/admin/comments/:commentId',
    isAuthenticated,
    ModerationController.deleteComment);
  router.get('/admin/users',
    isAuthenticated,
    ModerationController.users);
  router.get('/admin/users/:userId',
    isAuthenticated,
    ModerationController.user);
  router.post('/admin/users/:userId/sanctions',
    isAuthenticated,
    ModerationController.sanction);
  router.delete('/admin/users/:userId/sanctions/:kind',
    isAuthenticated,
    ModerationController.lift);
  router.get('/admin/filter-words',
    isAuthenticated,
    ModerationController.filterWords);
  router.post('/admin/filter-words',
    isAuthenticated,
    ModerationController.addFilterWord);
  router.delete('/admin/filter-words/:wordId',
    isAuthenticated,
    ModerationController.removeFilterWord);
  router.get('/admin/audit',
    isAuthenticated,
    ModerationController.audit);

  // The logged-in creator's puzzles in every status with their numbers, the
  // newest comments on them, one puzzle's statistics, and editor drafts.
  router.get('/my/puzzles',
    isAuthenticated,
    CreatorController.mine);
  router.get('/my/feedback',
    isAuthenticated,
    CreatorController.feedback);
  router.get('/my/puzzles/:puzzleId/stats',
    isAuthenticated,
    CreatorController.puzzleStats);
  router.get('/drafts',
    isAuthenticated,
    DraftController.index);
  router.post('/drafts',
    draftLimiter,
    isAuthenticated,
    DraftController.post);
  router.get('/drafts/:draftId',
    isAuthenticated,
    DraftController.show);
  router.put('/drafts/:draftId',
    draftLimiter,
    isAuthenticated,
    DraftController.put);
  router.delete('/drafts/:draftId',
    isAuthenticated,
    DraftController.delete);

  // User area (docs/USER_AREA_PLAN.md). "me/dashboard" is registered before
  // ":userId"; who may see stats and solves is decided in utils/userPrivacy.js.
  // Own account (Settings › Konto & Sicherheit), before ":userId" too.
  router.get('/users/me',
    isAuthenticated,
    AccountController.me);
  router.get('/users/me/data',
    isAuthenticated,
    AccountController.dataSummary);
  router.post('/users/me/password',
    accountLimiter,
    isAuthenticated,
    AccountController.changePassword);
  router.post('/users/me/email',
    accountLimiter,
    isAuthenticated,
    AccountController.changeEmail);
  router.delete('/users/me/email',
    isAuthenticated,
    AccountController.cancelEmailChange);
  router.get('/users/me/sessions',
    isAuthenticated,
    AccountController.sessions);
  router.delete('/users/me/sessions',
    isAuthenticated,
    AccountController.revokeAllSessions);
  router.delete('/users/me/sessions/:sessionId',
    isAuthenticated,
    AccountController.revokeSession);
  // Tutorial progress on the account ("Lernen"); guests upload theirs once.
  router.get('/users/me/tutorials',
    isAuthenticated,
    TutorialController.mine);
  router.post('/users/me/tutorials',
    progressLimiter,
    isAuthenticated,
    TutorialController.importDone);
  // Story progress on the account ("Fälle"); guests upload theirs once.
  router.get('/users/me/story',
    isAuthenticated,
    StoryController.mine);
  router.post('/users/me/story',
    progressLimiter,
    isAuthenticated,
    StoryController.importProgress);
  router.put('/users/me/story/:caseId',
    progressLimiter,
    isAuthenticated,
    StoryController.save);
  router.get('/users/me/following',
    isAuthenticated,
    ProfileController.following);
  router.get('/users/me/dashboard',
    isAuthenticated,
    UserAreaController.dashboard);
  router.get('/users/:userId/stats',
    isAuthenticated,
    UserAreaController.stats);
  router.get('/users/:userId/solves',
    isAuthenticated,
    UserAreaController.solves);
  router.get('/users/:userId/achievements',
    isAuthenticated,
    UserAreaController.achievements);

  // Public profile (login optional), "Du vs. X", follow and report
  // (controllers/ProfileController.js, user area Phase 5).
  router.get('/users/:userId',
    ProfileController.show);
  router.get('/users/:userId/compare',
    isAuthenticated,
    ProfileController.compare);
  router.post('/users/:userId/follow',
    followLimiter,
    isAuthenticated,
    ProfileController.follow);
  router.delete('/users/:userId/follow',
    followLimiter,
    isAuthenticated,
    ProfileController.unfollow);
  router.get('/users/:userId/followers',
    isAuthenticated,
    ProfileController.followers);
  router.post('/users/:userId/report',
    reportLimiter,
    isAuthenticated,
    ProfileController.report);

  // Profile and settings (validated in utils/userSettings.js)
  router.patch('/users/:userId',
    isAuthenticated,
    UserController.update);
  // Own account: data export and deletion (GDPR)
  router.get('/users/:userId/export',
    isAuthenticated,
    UserController.exportData);
  router.delete('/users/:userId',
    deleteAccountLimiter,
    isAuthenticated,
    UserController.destroy);
  // IDs of the puzzles a user solved (?type=nonogram for one type).
  router.get('/users/:userId/solved',
    UserController.solved);

  // Comments
  router.get('/puzzles/:puzzleId/comments',
    CommentController.index);
  router.post('/puzzles/:puzzleId/comments',
    isAuthenticated,
    isVerified,
    CommentController.post);
  router.delete('/comments/:commentId',
    isAuthenticated,
    CommentController.delete);
  router.post('/comments/:commentId/report',
    reportLimiter,
    isAuthenticated,
    CommentController.report);

  // Comment Upvote Routes
  router.get('/commentupvote',
    isAuthenticated,
    CommentUpvoteController.show);
  router.post('/commentupvote/:commentId',
    isAuthenticated,
    CommentUpvoteController.post);
  router.delete('/commentupvote/:commentId',
    isAuthenticated,
    CommentUpvoteController.delete);

  // Puzzles, all types. The type's plugin (shared/puzzles) decides what is
  // stored, what players see and which answers are correct.
  router.get('/puzzles',
    PuzzleController.index);
  router.post('/puzzles',
    isAuthenticated,
    isVerified,
    PuzzleController.post);
  // Tutorial paths ("Lernen"): the lessons of one type with their puzzle IDs.
  router.get('/tutorials/:type',
    TutorialController.path);
  // Checks a lesson's answer; logged in, it also finishes the lesson.
  router.post('/tutorials/:key/solve',
    checkLimiter,
    TutorialController.solve);
  // Story mode ("Fälle"): cases, one case without answers, answer checks.
  router.get('/story/cases',
    StoryController.index);
  router.get('/story/cases/:caseId',
    StoryController.show);
  router.post('/story/cases/:caseId/riddles/:riddleId/solve',
    storyLimiter,
    StoryController.solve);
  // Rätselhefte: printable sets of published puzzles with solutions.
  router.get('/booklets',
    BookletController.index);
  router.get('/booklets/:slug',
    BookletController.show);
  // Open-ended difficulty score: the all-time board and the caller's best.
  router.get('/puzzles/records/:type',
    PuzzleController.records);
  router.get('/puzzles/legacy/:type/:legacyId',
    PuzzleController.legacy);
  router.get('/puzzles/:puzzleId',
    PuzzleController.show);
  // Best-time board of a puzzle (login optional: adds the viewer's place).
  router.get('/puzzles/:puzzleId/times',
    PuzzleController.times);
  // Next puzzle of the same type the player has not solved (login optional).
  router.get('/puzzles/:puzzleId/next',
    PuzzleController.next);
  // The full puzzle including its solution, for editing: owner or Admin.
  router.get('/puzzles/:puzzleId/source',
    isAuthenticated,
    PuzzleController.source);
  router.put('/puzzles/:puzzleId',
    isAuthenticated,
    isVerified,
    PuzzleController.put);
  router.post('/puzzles/:puzzleId/check',
    checkLimiter,
    PuzzleController.check);
  // "Tipp" / "Prüfen" for types whose solution the browser does not have.
  router.post('/puzzles/:puzzleId/assist',
    assistLimiter,
    PuzzleController.assist);
  // The body must contain the answer, which is verified before the solve
  // is recorded.
  router.post('/puzzles/:puzzleId/solve',
    isAuthenticated,
    PuzzleController.solve);

  // The logged-in user's saved game of a puzzle (continue on another
  // device) and best time.
  router.get('/puzzles/:puzzleId/progress',
    isAuthenticated,
    PuzzleController.progress);
  router.put('/puzzles/:puzzleId/progress',
    progressLimiter,
    isAuthenticated,
    PuzzleController.saveProgress);
  router.delete('/puzzles/:puzzleId/progress',
    isAuthenticated,
    PuzzleController.deleteProgress);

  // The logged-in user's rating of a puzzle (1-5)
  router.get('/puzzles/:puzzleId/rating',
    isAuthenticated,
    PuzzleController.myRating);
  router.put('/puzzles/:puzzleId/rating',
    isAuthenticated,
    PuzzleController.rate);
  router.delete('/puzzles/:puzzleId/rating',
    isAuthenticated,
    PuzzleController.unrate);

  // Start page: counts, puzzle of the day, popular puzzles, top players
  router.get('/home',
    HomeController.index);

  // Rankings Route
  router.get('/rankings',
    RankingController.index);

  // Health check route
  router.get('/', (req, res) => {
    res.json({ message: 'Backend API is running' });
  });

  return router;
};
