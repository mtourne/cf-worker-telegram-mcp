export const authHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Telegram MCP Authentication</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }

        .container {
            background: white;
            border-radius: 12px;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
            max-width: 450px;
            width: 100%;
            padding: 40px;
        }

        h1 {
            color: #333;
            margin-bottom: 10px;
            font-size: 24px;
        }

        .subtitle {
            color: #666;
            margin-bottom: 30px;
            font-size: 14px;
        }

        .status {
            padding: 12px 16px;
            border-radius: 8px;
            margin-bottom: 24px;
            font-size: 14px;
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .status.success {
            background: #d4edda;
            color: #155724;
            border: 1px solid #c3e6cb;
        }

        .status.warning {
            background: #fff3cd;
            color: #856404;
            border: 1px solid #ffeaa7;
        }

        .status.error {
            background: #f8d7da;
            color: #721c24;
            border: 1px solid #f5c6cb;
        }

        .status-icon {
            font-size: 18px;
        }

        .form-group {
            margin-bottom: 20px;
        }

        label {
            display: block;
            color: #555;
            margin-bottom: 8px;
            font-size: 14px;
            font-weight: 500;
        }

        input[type="text"],
        input[type="password"] {
            width: 100%;
            padding: 12px 16px;
            border: 2px solid #e1e8ed;
            border-radius: 8px;
            font-size: 16px;
            transition: border-color 0.2s;
        }

        input[type="text"]:focus,
        input[type="password"]:focus {
            outline: none;
            border-color: #667eea;
        }

        button {
            width: 100%;
            padding: 14px 24px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            border: none;
            border-radius: 8px;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
            transition: transform 0.2s, box-shadow 0.2s;
        }

        button:hover {
            transform: translateY(-2px);
            box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
        }

        button:active {
            transform: translateY(0);
        }

        button:disabled {
            opacity: 0.6;
            cursor: not-allowed;
            transform: none;
        }

        .info {
            margin-top: 20px;
            padding: 16px;
            background: #f8f9fa;
            border-radius: 8px;
            font-size: 13px;
            color: #666;
        }

        .info strong {
            color: #333;
        }

        .loading {
            display: inline-block;
            width: 16px;
            height: 16px;
            border: 2px solid #ffffff;
            border-radius: 50%;
            border-top-color: transparent;
            animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
            to { transform: rotate(360deg); }
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Telegram MCP Server</h1>
        <p class="subtitle">Authenticate your Telegram account</p>

        <div id="status" class="status" style="display: none;">
            <span class="status-icon"></span>
            <span id="status-text"></span>
        </div>

        <div id="auth-form">
            <form id="start-auth-form" style="display: none;">
                <button type="submit" id="start-auth-btn">
                    Start Authentication
                </button>
                <div class="info">
                    Click to send a verification code to your phone number.
                </div>
            </form>

            <form id="code-form" style="display: none;">
                <div class="form-group">
                    <label for="code">Verification Code</label>
                    <input type="text" id="code" name="code" placeholder="12345" required autocomplete="off">
                </div>

                <div class="form-group" id="password-group" style="display: none;">
                    <label for="password">2FA Password (if enabled)</label>
                    <input type="password" id="password" name="password" placeholder="Your 2FA password">
                </div>

                <button type="submit" id="submit-code-btn">
                    Verify Code
                </button>

                <div class="info">
                    Check your Telegram app for the verification code.
                </div>
            </form>

            <div id="authenticated" style="display: none;">
                <div class="status success">
                    <span class="status-icon">✓</span>
                    <span>Successfully authenticated!</span>
                </div>
                <div class="info">
                    Your Telegram account is connected. You can now close this page and use the MCP server.
                </div>
            </div>
        </div>
    </div>

    <script>
        const statusEl = document.getElementById('status');
        const statusIcon = statusEl.querySelector('.status-icon');
        const statusText = document.getElementById('status-text');
        const startAuthForm = document.getElementById('start-auth-form');
        const codeForm = document.getElementById('code-form');
        const authenticatedEl = document.getElementById('authenticated');
        const startAuthBtn = document.getElementById('start-auth-btn');
        const submitCodeBtn = document.getElementById('submit-code-btn');
        const passwordGroup = document.getElementById('password-group');

        function showStatus(type, message, icon = '') {
            statusEl.className = \`status \${type}\`;
            statusIcon.textContent = icon;
            statusText.textContent = message;
            statusEl.style.display = 'flex';
        }

        function hideStatus() {
            statusEl.style.display = 'none';
        }

        async function checkAuthState() {
            try {
                const response = await fetch(\`\${window.location.pathname}/status\`);
                const data = await response.json();

                if (data.state === 'authenticated') {
                    startAuthForm.style.display = 'none';
                    codeForm.style.display = 'none';
                    authenticatedEl.style.display = 'block';
                } else if (data.state === 'awaiting_code') {
                    startAuthForm.style.display = 'none';
                    codeForm.style.display = 'block';
                    authenticatedEl.style.display = 'none';
                } else {
                    startAuthForm.style.display = 'block';
                    codeForm.style.display = 'none';
                    authenticatedEl.style.display = 'none';
                }
            } catch (error) {
                showStatus('error', 'Failed to check authentication status', '✗');
            }
        }

        startAuthForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            hideStatus();
            startAuthBtn.disabled = true;
            startAuthBtn.innerHTML = '<span class="loading"></span>';

            try {
                const response = await fetch(\`\${window.location.pathname}/start\`, {
                    method: 'POST'
                });
                const data = await response.json();

                if (response.ok) {
                    showStatus('success', 'Verification code sent to your phone!', '✓');
                    await checkAuthState();
                } else {
                    showStatus('error', data.error || 'Failed to start authentication', '✗');
                    startAuthBtn.disabled = false;
                    startAuthBtn.textContent = 'Start Authentication';
                }
            } catch (error) {
                showStatus('error', \`Failed to start authentication: \${error.message}\`, '✗');
                startAuthBtn.disabled = false;
                startAuthBtn.textContent = 'Start Authentication';
            }
        });

        codeForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            hideStatus();
            submitCodeBtn.disabled = true;
            submitCodeBtn.innerHTML = '<span class="loading"></span>';

            const code = document.getElementById('code').value;
            const password = document.getElementById('password').value;

            try {
                const response = await fetch(\`\${window.location.pathname}/verify\`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ code, password: password || undefined })
                });
                const data = await response.json();

                if (response.ok) {
                    showStatus('success', 'Authentication successful!', '✓');
                    await checkAuthState();
                } else {
                    if (data.error?.includes('2FA password')) {
                        passwordGroup.style.display = 'block';
                        showStatus('warning', 'Please enter your 2FA password', '⚠');
                    } else {
                        showStatus('error', data.error || 'Invalid verification code', '✗');
                    }
                    submitCodeBtn.disabled = false;
                    submitCodeBtn.textContent = 'Verify Code';
                }
            } catch (error) {
                showStatus('error', \`Failed to verify code: \${error.message}\`, '✗');
                submitCodeBtn.disabled = false;
                submitCodeBtn.textContent = 'Verify Code';
            }
        });

        // Check initial auth state
        checkAuthState();
    </script>
</body>
</html>`;
