import { Injectable, signal, computed } from '@angular/core';
import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  User as FirebaseUser,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCustomToken,
} from 'firebase/auth';
import { environment } from '../../environments/environment';
import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders,
} from '@angular/common/http';
import { catchError, firstValueFrom, map, Observable, throwError } from 'rxjs';

declare const google: any; // Declare the google object for Google Identity Services

interface UserData {
  name: string;
  email: string;
}

interface User {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  emailVerified: boolean;
  customClaims?: { [key: string]: any };
  // Firebase-specific properties to satisfy FirebaseUser
  isAnonymous?: boolean;
  metadata?: any;
  providerData?: any[];
  refreshToken?: string;
  tenantId?: string | null;
  delete?: () => Promise<void>;
  getIdToken?: (forceRefresh?: boolean) => Promise<string>;
  getIdTokenResult?: (forceRefresh?: boolean) => Promise<any>;
  reload?: () => Promise<void>;
  toJSON?: () => object;
  providerId?: string;
  phoneNumber?: string | null;
}

interface SignInResponse {
  idToken: string;
  refreshToken: string;
  expiresIn: string;
  user: User;
  sessionId: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private auth = getAuth(initializeApp(environment.firebaseConfig));
  private readonly currentUser = signal<User | FirebaseUser | null>(null);
  private readonly sessionId = signal<string | null>(null);
  // private readonly API_URL = 'https://127.0.0.1:8000';
  private readonly API_URL = "https://event-ticketing-nonp.onrender.com"
  isEmailVerified = signal<boolean>(false);

  // Computed signals for commonly used values
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly userEmail = computed(() => this.currentUser()?.email ?? null);

  constructor(private http: HttpClient) {
    onAuthStateChanged(this.auth, (user: FirebaseUser | null) => {
      this.currentUser.set(user);
    });
  }

  private isSecureContext(): boolean {
    return (
      window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost'
    );
  }

  async pingService(): Promise<boolean> {
    try {
      const response = await fetch(`${this.API_URL}/ping`, {
        method: 'GET',
        credentials: 'include'
      });
      if (response.ok) {
        console.log('Service pinged successfully');
        return true;
      }
      console.error('Ping failed:', response.status);
      return false;
    } catch (error) {
      console.error('Ping error:', error);
      return false;
    }
  }

  private async waitForGoogleScript(): Promise<void> {
    const maxAttempts = 30;
    const delay = 1000;
    for (let i = 0; i < maxAttempts; i++) {
      if (typeof google !== 'undefined') {
        console.log('Google object available after', i * delay, 'ms');
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    throw new Error('Google Identity Services script failed to load');
  }

  getCurrentUser() {
    return this.currentUser;
  }

  async signInWithGoogle(): Promise<string> {
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(this.auth, provider);
      const user = result.user;
      const idToken = await user.getIdToken();
      const response = await firstValueFrom(
        this.http.post<SignInResponse>(`${this.API_URL}/signin-google`, {
          idToken,
        })
      );
      this.currentUser.set(user);
      this.sessionId.set(response.sessionId);
      this.isEmailVerified.set(response.user.emailVerified);
      return `Signed in as ${user.email}`;
    } catch (error: any) {
      throw new Error(error.message);
    }
  }

  async signInWithGoogleOIDC(): Promise<void> {
    try {
      await this.waitForGoogleScript();
      console.log('Google script loaded, initiating OIDC sign-in');
      if (!this.isSecureContext()) {
        console.error('Secure context required for FedCM (https or localhost)');
        throw new Error('Secure context required for SSO sign-in');
      }
      return new Promise((resolve, reject) => {
        console.log('Initializing Google OIDC sign-in');
        google.accounts.id.initialize({
          client_id:
            '243436663667-6lpin34mvst7k3dd0jb078ogvclav6p6.apps.googleusercontent.com',
          callback: async (response: any) => {
            console.log('Google OIDC response:', response);
            const idToken = response.credential;
            if (!idToken) {
              console.error('No ID token received from Google OIDC');
              return reject(new Error('No ID token received from Google'));
            }
            try {
              console.log(
                'Sending idToken to /signin-oidc:',
                idToken.substring(0, 10) + '...'
              );
              // Send idToken to your backend for verification and Firebase token creation
              const firebaseCustomToken = await firstValueFrom(
                this.http
                  .post<{ customToken: string }>(
                    `${this.API_URL}/signin-oidc`,
                    { idToken },
                    { withCredentials: true }
                  )
                  .pipe(
                    catchError((error: HttpErrorResponse) => {
                      console.error('Backend request failed:', error);
                      if (error.status === 0) {
                        throw new Error(
                          'Backend request blocked, likely due to network or SSL issues. Please check your connection or trust the certificate.'
                        );
                      }
                      throw new Error(
                        `Backend request failed: ${error.message}`
                      );
                    })
                  )
              );
              console.log('Received customToken from /signin-oidc');
              // Sign in to Firebase using the custom token
              const userCredential = await signInWithCustomToken(
                this.auth,
                firebaseCustomToken.customToken
              );
              const user = userCredential.user;
              console.log(
                'Firebase custom token sign-in successful, user:',
                user.email
              );
              const sessionResponse = await firstValueFrom(
                this.http
                  .post<SignInResponse>(
                    `${this.API_URL}/create-session`,
                    { idToken: await user.getIdToken() },
                    { withCredentials: true }
                  )
                  .pipe(
                    catchError((error: HttpErrorResponse) => {
                      console.error('Backend request failed:', error);
                      if (error.status === 0) {
                        throw new Error(
                          'Backend request blocked, likely due to network or SSL issues. Please check your connection or trust the certificate.'
                        );
                      }
                      throw new Error(
                        `Backend request failed: ${error.message}`
                      );
                    })
                  )
              );
              this.currentUser.set(user);
              this.sessionId.set(sessionResponse.sessionId);
              this.isEmailVerified.set(user.emailVerified);
              console.log(
                'Session created, sessionId:',
                sessionResponse.sessionId
              );
              document.cookie = `sessionId=${sessionResponse.sessionId}; path=/; Secure; SameSite=Strict`;
              resolve();
            } catch (err: any) {
              console.error('Google OIDC sign-in failed:', err);
              reject(new Error(`Google OIDC sign-in failed: ${err.message}`));
            }
          },
          auto_select: false,
          cancel_on_tap_outside: true,
          context: 'signin',
          ux_mode: 'popup',
          use_fedcm_for_prompt: true,
        });
        console.log('Prompting Google OIDC sign-in');
        google.accounts.id.prompt();
      });
    } catch (error: any) {
      console.error('Error during Google OIDC sign-in:', error);
      throw new Error('SSO login failed: ', error.message);
    }
  }

  async signUp(
    email: string,
    password: string,
    userName: string
  ): Promise<string> {
    try {
      const userCredential = await createUserWithEmailAndPassword(
        this.auth,
        email,
        password
      );
      const user = userCredential.user;
      const response = await this.addUserData({
        name:
          userName || email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '') || '',
        email: user.email || '',
      });
      console.log('User data added (signup service):', response);

      this.isEmailVerified.set(response.is_verified);
      if (!response.is_verified) {
        await this.sendVerificationCode(user.email || '');
      }
      return `Signed up as ${user.email}`;
    } catch (error: any) {
      throw new Error(error.message);
    }
  }

  async signIn(email: string, password: string): Promise<any> {
    try {
      const payload = { email, password };
      const headers = this.currentUser()
        ? await this.getAuthHeaders()
        : undefined;
      const options = headers ? { headers } : {};

      const response: SignInResponse = await firstValueFrom(
        this.http
          .post<SignInResponse>(`${this.API_URL}/signin`, payload, options)
          .pipe(
            map((res) => {
              // Set user details in currentUser signal instead of localStorage
              this.currentUser.set(res.user);
              this.sessionId.set(res.sessionId);
              this.isEmailVerified.set(res.user.emailVerified);
              return res;
            }),
            catchError(this.handleError)
          )
      );

      return {
        message: `Signed in as ${response.user.email}`,
        user: response.user,
        uid: response.user.uid,
      };
    } catch (error: any) {
      throw new Error(error.message);
    }
  }

  async signOut(): Promise<void> {
    try {
      await this.auth.signOut();
      this.currentUser.set(null);
    } catch (error: any) {
      throw new Error(error.message);
    }
  }

  private async getAuthHeaders(): Promise<HttpHeaders> {
    const sessionId = this.sessionId();
    if (!sessionId) throw new Error('No user session found');
    const idToken = await this.getIdToken(sessionId);
    if (!idToken) throw new Error('Failed to retrieve ID token');
    return new HttpHeaders().set('Authorization', `Bearer ${idToken}`);
  }

  private async getIdToken(sessionId: string): Promise<string | null> {
    try {
      const response = await firstValueFrom(
        this.http
          .post<{ idToken: string }>(`${this.API_URL}/get-token`, { sessionId })
          .pipe(catchError(this.handleError))
      );
      return response.idToken;
    } catch (error: any) {
      throw new Error(`Failed to get ID token: ${error.message}`);
    }
  }

  async addUserData(userData: UserData): Promise<any> {
    try {
      const headers = await this.getAuthHeaders();
      return firstValueFrom(
        this.http.post(`${this.API_URL}/add-user`, userData, { headers })
      );
    } catch (error: any) {
      throw new Error(`Failed to add user data: ${error.message}`);
    }
  }

  async getUserData(): Promise<any> {
    try {
      const headers = await this.getAuthHeaders();
      return firstValueFrom(
        this.http.get(`${this.API_URL}/get-user`, { headers })
      );
    } catch (error: any) {
      throw new Error(`Failed to get user data: ${error.message}`);
    }
  }

  async sendVerificationCode(email: string): Promise<void> {
    try {
      const headers = await this.getAuthHeaders();
      firstValueFrom(
        this.http.post(
          `${this.API_URL}/send-verification`,
          { email },
          { headers }
        )
      );
    } catch (error: any) {
      throw new Error(`Failed to send verification code: ${error.message}`);
    }
  }

  async verifyCode(email: string, name: string, code: string): Promise<void> {
    try {
      const headers = await this.getAuthHeaders();
      firstValueFrom(
        this.http.post(
          `${this.API_URL}/verify-code`,
          { email, code },
          { headers }
        )
      );
      this.isEmailVerified.set(true);

      const user = this.currentUser();
      console.log('User from verifyCode:', user);
      if (user) {
        await this.addUserData({
          name: name || email.split('@')[0].replace(/[^a-zA-Z0-9]/g, ''),
          email: user.email || '',
        });
      }
    } catch (error: any) {
      throw new Error(`Failed to verify code: ${error.message}`);
    }
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'An error occurred';
    if (error.error && error.error.error) {
      errorMessage = error.error.error;
      if (errorMessage === 'Invalid email or password') {
        errorMessage = 'Incorrect email or password. Please try again.';
      }
    }
    return throwError(() => new Error(errorMessage));
  }
}
