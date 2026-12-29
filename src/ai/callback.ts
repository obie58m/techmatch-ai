// The return page of a web account sign-in (the client's signInCallback). It hands the answer back to the page that
// opened the sign-in popup and closes, loading nothing else of the app.

import { finishSignIn } from '@tensorpass/aiconnect/callback';

finishSignIn();
