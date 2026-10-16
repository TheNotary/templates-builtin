import { useMemo } from 'react';
import { useMsal } from '@azure/msal-react';
import { InteractionRequiredAuthError } from '@azure/msal-browser';
import { loginRequest } from '../authConfig.js';
import { config } from '../config.js';
import { createFoundryChatClient } from '../agent/foundryChatClient.js';
import { createConceptAgent } from '../agent/conceptAgent.js';

// The concept agent, calling Foundry with the signed-in user's token.
export function useConceptAgent() {
    const { instance } = useMsal();

    return useMemo(() => {
        async function getAccessToken() {
            const account = instance.getActiveAccount() ?? instance.getAllAccounts()[0];
            const request = { ...loginRequest, account };
            try {
                const result = await instance.acquireTokenSilent(request);
                return result.accessToken;
            } catch (error) {
                // Consent or a fresh sign-in is needed; this navigates away from the app.
                if (error instanceof InteractionRequiredAuthError) {
                    await instance.acquireTokenRedirect(request);
                }
                throw error;
            }
        }

        const chatClient = createFoundryChatClient({
            endpoint: config.foundryEndpoint,
            deploymentName: config.deploymentName,
            getAccessToken,
        });
        return createConceptAgent(chatClient);
    }, [instance]);
}
