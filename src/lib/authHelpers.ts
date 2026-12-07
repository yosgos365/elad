import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  indexedDBLocalPersistence,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';

export function encodeUsernameToEmail(rawUsername: string): string {
  const trimmed = rawUsername.trim();
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  const lower = trimmed.toLowerCase();
  if (/^[a-z0-9._-]+$/.test(lower)) {
    return `u_${lower}@shluchim-elad.app`;
  }
  const bytes = new TextEncoder().encode(lower);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `h_${hex}@shluchim-elad.app`;
}

export async function saveBrowserCredential(
  username: string,
  password: string,
  name?: string
): Promise<void> {
  try {
    const win = window as unknown as {
      PasswordCredential?: new (data: {
        id: string;
        password: string;
        name?: string;
      }) => Credential;
    };
    if (win.PasswordCredential && navigator.credentials?.store) {
      const cred = new win.PasswordCredential({
        id: username.trim(),
        password,
        name: name?.trim() || username.trim(),
      });
      await navigator.credentials.store(cred);
    }
  } catch {
    // Browser native <form> autocomplete handles credential storage as fallback
  }
}

async function createShaliachProfile(params: {
  uid: string;
  username: string;
  displayName: string;
}): Promise<void> {
  const usernameClean = params.username.trim().slice(0, 50);
  const displayNameClean = params.displayName.trim().slice(0, 80);
  const path = `shluchim/${params.uid}`;

  try {
    await setDoc(doc(db, 'shluchim', params.uid), {
      uid: params.uid,
      username: usernameClean,
      displayName: displayNameClean,
      isPublicViewable: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function ensureLocalPersistence(): Promise<void> {
  try {
    await setPersistence(auth, indexedDBLocalPersistence);
  } catch {
    try {
      await setPersistence(auth, browserLocalPersistence);
    } catch {
      // Fallback to active Auth persistence
    }
  }
}

export async function registerShaliach(params: {
  username: string;
  password: string;
}): Promise<User> {
  await ensureLocalPersistence();
  const cleanUsername = params.username.trim();
  const email = encodeUsernameToEmail(cleanUsername);
  const credential = await createUserWithEmailAndPassword(auth, email, params.password);
  const displayName = cleanUsername.slice(0, 80);

  await updateProfile(credential.user, { displayName });

  await createShaliachProfile({
    uid: credential.user.uid,
    username: cleanUsername.slice(0, 50),
    displayName,
  });

  await saveBrowserCredential(cleanUsername, params.password, displayName);
  return credential.user;
}

export async function loginShaliach(params: {
  username: string;
  password: string;
}): Promise<User> {
  await ensureLocalPersistence();
  const cleanUsername = params.username.trim();
  const email = encodeUsernameToEmail(cleanUsername);
  const credential = await signInWithEmailAndPassword(auth, email, params.password);
  const { user } = credential;

  const isAdminAccount =
    (user.email?.toLowerCase() === ADMIN_EMAIL && Boolean(user.emailVerified)) ||
    cleanUsername === 'מנהל' ||
    cleanUsername.toLowerCase() === ADMIN_EMAIL;

  if (!isAdminAccount) {
    let isAdminByDoc = false;
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      isAdminByDoc = adminSnap.exists();
    } catch {
      isAdminByDoc = false;
    }

    if (!isAdminByDoc) {
      let profileExists = false;
      try {
        const snap = await getDoc(doc(db, 'shluchim', user.uid));
        profileExists = snap.exists();
      } catch {
        profileExists = false;
      }
      if (!profileExists) {
        await createShaliachProfile({
          uid: user.uid,
          username: cleanUsername.slice(0, 50),
          displayName: (user.displayName || cleanUsername).slice(0, 80),
        });
      }
    }
  }

  await saveBrowserCredential(
    cleanUsername,
    params.password,
    user.displayName || cleanUsername
  );
  return user;
}

export async function loginWithGoogle(): Promise<User> {
  await ensureLocalPersistence();
  const credential = await signInWithPopup(auth, googleProvider);
  const { user } = credential;

  if (user.email?.toLowerCase() === ADMIN_EMAIL) {
    return user;
  }

  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminSnap.exists()) {
      return user;
    }
  } catch {
    // Proceed to check shluchim profile
  }

  let profileExists = false;
  try {
    const profileSnap = await getDoc(doc(db, 'shluchim', user.uid));
    profileExists = profileSnap.exists();
  } catch {
    // Non-existent shluchim doc fails resource.data.isPublicViewable rule with permission-denied
    profileExists = false;
  }

  if (!profileExists) {
    const emailPrefix = user.email?.split('@')[0] || '';
    const displayName = (user.displayName || emailPrefix || 'שליח').trim().slice(0, 80);
    const username = (emailPrefix || user.displayName || user.uid).trim().slice(0, 50);
    await createShaliachProfile({
      uid: user.uid,
      username,
      displayName,
    });
  }

  return user;
}

export async function logoutShaliach(): Promise<void> {
  await signOut(auth);
}
