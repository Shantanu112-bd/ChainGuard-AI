# Privacy Policy for ChainGuard AI

## Zero-Knowledge Smart Contract Security

At ChainGuard AI, we treat your smart contract code with the highest security standards. We understand that pre-launch smart contracts contain critical intellectual property and unpatched vulnerabilities.

### 1. Data Encryption at Rest
All smart contract code submitted to our platform is encrypted at rest using **AES-256-GCM**.
The encryption keys are managed securely and rotated automatically. Your plaintext code is never stored in our PostgreSQL database.

### 2. AI Agent Processing
We utilize Google Gemini 1.5 Pro for analysis. According to our enterprise agreements with our AI providers:
- Your smart contract code is **not used to train** future models.
- The prompts and completions are retained only for abuse-monitoring purposes strictly limited by the provider's enterprise privacy commitments.

### 3. Telemetry and Logging
We use Sentry for application performance monitoring and error tracking. We have implemented strict `beforeSend` sanitization:
- **IP Addresses** are stripped.
- **Email Addresses** are stripped from error payloads.
- **Contract Code** is aggressively redacted from any error stack trace to prevent leakage into third-party logging providers.

### 4. Data Retention
Audit results and encrypted contract code are retained for 30 days to allow you to review your findings. After 30 days, all associated data is permanently deleted from our servers.

For any privacy-related inquiries, please contact privacy@chainguard.ai.
