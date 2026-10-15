import { AuthenticatedTemplate, UnauthenticatedTemplate, useMsal } from '@azure/msal-react';
import { InteractionStatus } from '@azure/msal-browser';
import { loginRequest } from './authConfig.js';
import AppLayout from './components/AppLayout.jsx';
import ChatInterface from './components/ChatInterface.jsx';

export default function App() {
    const { instance, accounts, inProgress } = useMsal();
    const account = instance.getActiveAccount() ?? accounts[0] ?? null;

    const headerActions = (
        <AuthenticatedTemplate>
            <span className="user">{account?.username}</span>
            <button type="button" onClick={() => instance.logoutRedirect()}>
                Sign out
            </button>
        </AuthenticatedTemplate>
    );

    return (
        <AppLayout headerActions={headerActions}>
            <>
                <UnauthenticatedTemplate>
                    <section className="sign-in">
                        <p>
                            Sign in with your Microsoft Entra account to call the model on Microsoft
                            Foundry.
                        </p>
                        <button
                            type="button"
                            className="primary"
                            disabled={inProgress !== InteractionStatus.None}
                            onClick={() => instance.loginRedirect(loginRequest)}
                        >
                            Sign in
                        </button>
                    </section>
                </UnauthenticatedTemplate>

                <AuthenticatedTemplate>
                    <ChatInterface />
                </AuthenticatedTemplate>
            </>
        </AppLayout>
    );
}
