# ADR 0002. University identity and public authorship

Accepted for v0.1.0.

An approved school operates each configured issuer. Authenticate using authorization code with PKCE, a browser-bound state and nonce. Key accounts by the verified issuer and subject. Preserve the provider's authorized real name privately when available. Absence of that claim permits account creation.

Require an editable unique username and a non-unique display name for publication or following. Connect publications to an immutable user ID. Public projections show the current handle and display name. Include school names only when the member enables disclosure. Team-related disclosure requires future product work. Development and CI use a containerized Dex issuer and test identities.

The institution must grant a client and approve the requested claims. Shanghai Jiao Tong University documents name access through its client application process. Tongji documents a university identifier and additional permission-dependent data. Operator configuration records what each issuer actually grants. [jAccount integration](https://developer.sjtu.edu.cn/auth/jaccount.html) · [Tongji authentication](https://api.tongji.edu.cn/docs/intro/develop/authentication) · [OpenID Connect claim stability](https://openid.net/specs/openid-connect-core-1_0.html#ClaimStability)
