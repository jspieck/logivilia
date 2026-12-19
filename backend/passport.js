const passport = require('passport');
const {User} = require('./models');
const { checkToken } = require('./utils/sessions');
const { isLocked } = require('./utils/moderation');

const JwtStrategy = require('passport-jwt').Strategy;
const ExtractJwt = require('passport-jwt').ExtractJwt;

const config = require('./config/config');

// The token carries the user id and the session id (utils/sessions.js). A
// token whose session was signed out is rejected like an invalid one.
passport.use(
  new JwtStrategy({
    jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    secretOrKey: config.authentication.jwtSecret
  }, async function(jwtPayload, done) {
    try {
      const user = await User.findOne({
        where: {
          id: jwtPayload.id
        }
      });
      if (!user) {
        return done(new Error(), false);
      }
      // A locked account (utils/moderation.js) is signed out everywhere;
      // isAuthenticated tells the user why.
      if (isLocked(user)) {
        return done(null, false, { code: 'ACCOUNT_LOCKED', reason: user.lockReason || null });
      }
      const session = await checkToken(jwtPayload, user);
      if (session === false) {
        return done(null, false);
      }
      // Not a column: which session this request belongs to ("Dieses Gerät").
      user.sessionId = session ? session.id : null;
      return done(null, user);
    } catch(err) {
      return done(new Error(), false);
    }
  })
);

module.exports = passport;
