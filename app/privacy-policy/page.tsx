import Link from "next/link";

export const metadata = {
  title: "Privacy Policy | SOLE MARKET PH",
  description: "Learn how SOLE MARKET PH collects, uses, stores, shares, and protects personal information."
};

const sections = [
  {
    id: "information-we-collect",
    title: "Information We Collect",
    body: <>
      <p>Depending on how you use SOLE MARKET PH, we may collect the following categories of information:</p>
      <ul>
        <li><b>Account and authentication information:</b> email address, account identifiers, and authentication-related information needed to create, sign in to, and secure an account. Passwords are handled through the authentication service and are not displayed to marketplace users. When creating an account, we also record the applicable policy versions, agreement to the Terms of Use and Community Guidelines, acknowledgment of this Privacy Policy, and the server-recorded timestamp of that action.</li>
        <li><b>Profile information:</b> display name, seller or store name, general location, biography, phone or other contact details, and third-party messaging or social media links that you provide.</li>
        <li><b>Marketplace content:</b> product titles, brands, categories, sizes, prices, descriptions, photographs, seller details, listing status, and other information you submit when creating or managing a listing.</li>
        <li><b>Seller verification information:</b> seller type, legal name, phone number, email, address, social media page URL, business name, registration type, verification status, and documents you submit, which may include a government-issued ID or business registration document.</li>
        <li><b>Subscription and payment-review information:</b> selected plan, amount, payment method or channel, transaction/reference details, proof-of-payment files, dates, and review or subscription status. We do not ask you to send passwords, PINs, or one-time banking codes.</li>
        <li><b>Referral information:</b> referral partner application details (including name, social page link, promotion plan, and payout account or e-wallet number), referral codes and links, referral relationships, referred-user or seller records, commission calculations, activity reports, promotional video links, and payout records when the referral program is used.</li>
        <li><b>Discovery and listing authorization:</b> store or page name, linked page URL, picture, category, location, contact details, submitter identity, authorization status, signer's name and role, electronic signature, consent timestamp, and agreement version, where provided.</li>
        <li><b>Supplier Hub:</b> application and eligibility information, business and contact details, supporting identity or registration documents, review status, and bulk offers, photos, prices, and comments.</li>
        <li><b>Sole Room:</b> discussions, photos, comments, reactions, seller mentions, vouches, shares, original post references, and related account and time information.</li>
        <li><b>Sole Talk and video calls:</b> messages, sender and recipient identifiers, conversation records, timestamps, read status, and connection and signaling information; optional microphone and camera access is used for live calls.</li>
        <li><b>Optional search and location features:</b> a photo selected or captured for image search, search text or recognized speech, and location coordinates when you choose to enable the relevant feature.</li>
        <li><b>Safety, moderation, and support information:</b> reports, complaints, listing-review outcomes, support messages, administrative notes, and information needed to investigate suspicious or abusive activity.</li>
        <li><b>Technical and usage information:</b> device and browser details, diagnostic and security logs, page paths, search terms, product interactions, and timestamps to the extent made available by the website, hosting, analytics, or other service providers.</li>
        <li><b>Session analytics:</b> the platform may use a random browser-session identifier and event information to understand visits and improve marketplace features. Where analytics are configured as described by the platform, these events are not linked to your name, email address, IP address, or account ID.</li>
        <li><b>Notification information:</b> if you choose to enable browser push notifications, the browser may provide a push endpoint and subscription keys needed to deliver those notifications.</li>
      </ul>
      <p>Please provide only information that is accurate and necessary. Do not place government IDs, payment proofs, passwords, or other sensitive information in public listing descriptions or public profile fields.</p>
    </>
  },
  {
    id: "how-we-use-information",
    title: "How We Use Information",
    body: <>
      <p>We use information for legitimate marketplace and operational purposes, including to:</p>
      <ul>
        <li>create, authenticate, maintain, and secure user accounts, and document policy agreements and acknowledgments;</li>
        <li>display marketplace listings and seller profiles, and help buyers discover and contact sellers;</li>
        <li>review seller verification submissions and manage seller access to posting features;</li>
        <li>review store listing authorizations and supplier applications, publish approved directory entries and eligible supplier offers, and maintain authorization evidence;</li>
        <li>provide community discussions, reactions, sharing, seller mentions, private messaging, and live calling features;</li>
        <li>provide optional image matching, voice search, location-based discovery, and relevant search results;</li>
        <li>administer subscriptions, review payment evidence, maintain transaction records, and manage renewals or membership status;</li>
        <li>operate referral links, calculate commissions, review required partner activity, and document payouts;</li>
        <li>review listings, respond to reports and support requests, and enforce our Terms of Use and Community Guidelines;</li>
        <li>detect, investigate, and help prevent fraud, scams, impersonation, security incidents, and prohibited activity;</li>
        <li>operate optional notifications, troubleshoot errors, maintain the platform, and improve its features and user experience;</li>
        <li>understand aggregate or session-based marketplace activity; and</li>
        <li>comply with applicable laws, lawful requests, and regulatory obligations.</li>
      </ul>
    </>
  },
  {
    id: "legal-bases",
    title: "Legal Bases for Processing",
    body: <>
      <p>Under the Philippine Data Privacy Act of 2012 (Republic Act No. 10173) and its implementing rules, we process personal information only when an applicable lawful basis permits it. Depending on the purpose and information involved, that basis may include:</p>
      <ul>
        <li><b>Consent:</b> when you voluntarily agree to a specific activity, such as enabling optional browser notifications or providing information for a purpose that requires consent.</li>
        <li><b>Contract or steps requested before a contract:</b> when information is needed to create and manage your account or provide marketplace, seller, or subscription features you request.</li>
        <li><b>Legal obligation:</b> when processing is necessary to comply with applicable laws, regulations, recordkeeping, or lawful government requests.</li>
        <li><b>Legitimate interests:</b> when reasonably necessary for platform security, fraud prevention, moderation, service improvement, and protection of users, provided those interests are not overridden by your rights and interests.</li>
      </ul>
      <p>The applicable basis depends on the specific processing activity. Where we rely on consent, you may withdraw it subject to legal and operational limits. Withdrawal does not affect processing lawfully carried out before withdrawal. Where sensitive personal information is involved, such as government-issued identification, we process it only under a basis specifically permitted by applicable law. Browser permissions can be managed independently of any consent required by law.</p>
    </>
  },
  {
    id: "legal-compliance",
    title: "Applicable Philippine Laws and Regulatory Compliance",
    body: <>
      <p>Our collection, use, storage, disclosure, and protection of personal information are principally governed by the Philippine Data Privacy Act of 2012 (Republic Act No. 10173), its Implementing Rules and Regulations, and applicable issuances of the National Privacy Commission.</p>
      <p>Depending on the service and activity involved, our marketplace operations may also be subject to the Consumer Act of the Philippines (Republic Act No. 7394), the Internet Transactions Act of 2023 (Republic Act No. 11967), and the Electronic Commerce Act of 2000 (Republic Act No. 8792), together with their applicable implementing rules and regulations. These laws may require us to maintain records, address complaints, protect users, or respond to lawful regulatory requests.</p>
      <p>We process personal information for these compliance purposes only when an applicable lawful basis permits it. This section does not reduce any privacy right or legal protection available to you.</p>
    </>
  },
  {
    id: "public-and-private",
    title: "Public and Private Information",
    body: <>
      <p><b>Information that may be public:</b> approved product listings, listing photographs and descriptions, prices, sizes, seller or store display names, general location, and contact links or profile details that you choose to publish may be visible to marketplace visitors. Approved Discovery listings, published supplier offers, and community posts, comments, reactions, and seller mentions may also be visible to their intended audience. A shared stock link may be viewed without signing in.</p>
      <p><b>Information intended to remain private:</b> login credentials, account identifiers not displayed publicly, government IDs, business registration documents, private contact and address details, payment evidence, referral payout details, support conversations, private Sole Talk messages, nonpublic supplier applications, signed authorization evidence, and internal verification or moderation notes are not intended for public display. Messages and shared discussions are made available to their intended recipients; limited authorized access or legally required disclosure may apply.</p>
      <p>Do not include confidential or sensitive personal information in a public listing. A public third-party messaging or social media link may allow visitors to contact you through that third-party service, which then handles information under its own policies.</p>
    </>
  },
  {
    id: "seller-verification",
    title: "Seller Verification Information",
    body: <>
      <p>When you apply for seller verification, we use the information and documents you submit to assess the seller account and help protect marketplace users.</p>
      <ul>
        <li>If you use a personal social media or messaging account as your seller contact, the platform may require a valid government-issued ID for identity review.</li>
        <li>If you use a social media Page or represent a business, the platform may require business registration documents, such as DTI, SEC, CDA, or other applicable records.</li>
        <li>Verification documents are for authorized review, fraud prevention, and platform security. They should not be displayed as public listing content.</li>
      </ul>
      <p>Submitting documents does not guarantee approval. We may request clarification, reject incomplete or inconsistent submissions, or take action where we identify suspected fraud or misuse. Access to these documents should be limited to personnel and service providers who need it for the review process.</p>
    </>
  },
  {
    id: "discovery-and-supplier-hub",
    title: "Discovery and Supplier Hub",
    body: <>
      <p>Discovery displays store information submitted or authorized by the store owner or an authorized representative. We use the supplied store name, link, image, category, location and contact information to operate the directory. Owner or representative identity, electronic signature, authorization timestamp, agreement version, and associated records are used to confirm permission, review submissions, resolve disputes and document authorization. Authorization evidence is not intended for public display.</p>
      <p>Only authorized entries are eligible for public display. An owner or authorized representative may request correction, withdrawal of authorization, or removal through Support; relevant evidence may be retained where lawful and necessary. Publicly accessible information is not by itself permission to publish another store's listing.</p>
      <p>For Supplier Hub, we use application information and supporting documents to assess eligibility and prevent fraud. Approved suppliers may publish offers, photos, prices, availability, contact information and comments for the relevant audience. Supporting identity and business documents are subject to the verification and access safeguards described in this Policy.</p>
    </>
  },
  {
    id: "sole-room",
    title: "Sole Room, Legit Checks, and Vouching",
    body: <>
      <p>When you post or interact in Sole Room, your display information, discussions, images, comments, reactions, seller tags, and timestamps may be associated with your account and visible to the relevant community audience. When you share a discussion, the recipient may receive the shared content or a preview and a reference to its original post. We use these records to deliver community features, review reports and address abuse.</p>
      <p>Do not post private identification documents, confidential conversations or personal information about other people without the required permission and lawful basis. Vouches and legit-check comments are user-generated opinions, not independent authentication by SOLE MARKET PH. Other users may save or share material you publish; removing the original post may not remove copies already shared or records lawfully retained.</p>
    </>
  },
  {
    id: "sole-talk-and-calls",
    title: "Sole Talk, Messaging, and Video Calls",
    body: <>
      <p>Sole Talk processes messages, conversation participants, timestamps, and read status to deliver conversations, shared discussions and related features. Messages are intended for the participants rather than public display. Authorized access may be necessary for service operation, security, abuse investigation, lawful requests or dispute handling as permitted by law.</p>
      <p>When you start or accept a live call, your browser may ask permission to use your microphone or camera. Your audio and video are transmitted to the other participant during the call; real-time signaling and network connectivity information may be processed by the platform and connectivity providers to establish the connection. The current call feature does not include built-in recording. We cannot prevent a participant from using their own capture tools; recording or sharing must comply with applicable law and the necessary permissions.</p>
      <p>You can decline calls and manage microphone or camera permissions in your browser or device settings. Disabling these permissions may prevent the corresponding call feature from working.</p>
    </>
  },
  {
    id: "optional-search-location",
    title: "Image Search, Voice Search, and Location",
    body: <>
      <p>When you use optional image search, the image you select or capture and relevant candidate listing photos may be sent to a third-party image analysis service to suggest visually similar listings. Do not submit an image containing sensitive personal information or another person's private content without lawful permission. Suggested results may be inaccurate and are not a guarantee of authenticity, price, or availability.</p>
      <p>Voice search uses browser speech recognition where supported; audio may be processed by the browser's speech service, and recognized text is used for search. If you choose a location-based feature, your device may provide coordinates, which may be sent to a geocoding service to identify an area and help present relevant listings or stores.</p>
      <p>These features are optional. You can search manually, decline permissions, or revoke them through your browser settings. External providers may process information under their own privacy practices; their processing and retention may differ from the Platform's.</p>
    </>
  },
  {
    id: "subscriptions-and-payments",
    title: "Subscription and Payment Information",
    body: <>
      <p>For seller subscriptions, we may process the plan selected, payment amount, payment channel or method, reference details, submitted receipt or proof of payment, review notes, and subscription status.</p>
      <p>Payment evidence is used to verify and administer subscriptions, resolve payment questions, maintain accounting records, and investigate suspected misuse. Do not send your bank, e-wallet, or payment account password, PIN, or one-time passcode to us. When you use a bank, e-wallet, or other payment service, that provider may separately process your information under its own privacy notice.</p>
      <p>We retain payment and subscription records only as needed for the purposes described in this Policy and applicable recordkeeping obligations.</p>
    </>
  },
  {
    id: "referrals",
    title: "Referral Information",
    body: <>
      <p>If you participate in the referral program, we may process referral codes and links, the relationship between the referring and referred accounts, qualifying subscription records, commission amounts, partner application details, social page links, promotion plans, activity reports, promotional video links, payout account or e-wallet numbers, payout status, and payout references.</p>
      <p>This information is used to attribute referrals, calculate eligible commissions, review partner activity and eligibility, prevent abuse, review disputes, and document payouts. Referral information is not intended to be shown publicly except for information you deliberately share through your referral link or code.</p>
    </>
  },
  {
    id: "sharing",
    title: "Sharing of Information and Service Providers",
    body: <>
      <p>We do not sell personal information. We may disclose or make information available only as reasonably needed for the purposes in this Policy, including to:</p>
      <ul>
        <li><b>Platform service providers:</b> providers used for database, authentication, file storage, hosting, deployment, security, or technical operations. The platform may use third-party providers for database, authentication, file storage, website hosting, deployment, security, and technical delivery.</li>
        <li><b>Authorized platform personnel:</b> administrators or reviewers who need access to manage seller verification, payment reviews, referrals, support, moderation, or security.</li>
        <li><b>Third-party services you choose to use:</b> for example, third-party messaging or social media services when you follow an external link or contact a seller through those services.</li>
        <li><b>Optional feature providers:</b> image analysis, browser speech recognition, geocoding, and real-time connectivity and signaling providers, as needed when you choose those features.</li>
        <li><b>Other users:</b> as needed to display information you choose to publish or to deliver messages, calls, discussion shares, and other interactions to their intended recipients.</li>
        <li><b>Authorities and other parties:</b> when disclosure is required by law or lawful process, or is reasonably necessary to protect users, enforce platform rules, investigate fraud, or address security or safety concerns.</li>
      </ul>
      <p>Service providers may process information in countries outside the Philippines. Where this occurs, we will take reasonable steps, consistent with applicable law and our arrangements with providers, to protect the information. Third-party providers may also process information independently under their own terms and privacy policies.</p>
    </>
  },
  {
    id: "cookies-and-tracking",
    title: "Cookies, Browser Storage, and Tracking",
    body: <>
      <p>The website and its service providers may use cookies, browser storage, session identifiers, or similar technologies for functions such as authentication, security, remembering preferences, optional notifications, and understanding how the platform is used.</p>
      <p>Session analytics may record page paths, search terms, product interactions, and event timestamps using a random session identifier. Optional browser push notifications use browser-provided subscription information only when you enable them.</p>
      <p>You can manage or clear cookies and browser storage through your browser settings. Blocking essential storage may affect sign-in or other website functions. If optional analytics or notification controls are presented, you may use those controls to manage the relevant feature.</p>
    </>
  },
  {
    id: "security-and-retention",
    title: "Data Storage, Security, and Retention",
    body: <>
      <p>We use reasonable organizational, physical, and technical safeguards intended to protect personal information against unauthorized access, alteration, disclosure, loss, or misuse. These may include access restrictions, authentication controls, secure connections, provider security features, and limiting access to sensitive documents to authorized reviewers.</p>
      <p>No website, transmission, or storage system can be guaranteed completely secure. You are responsible for protecting your login credentials and for notifying us through the support channel if you suspect unauthorized use of your account.</p>
      <p>We do not state a single fixed retention period for every category of information because the period depends on the purpose and applicable requirements. We retain information only for as long as reasonably necessary to:</p>
      <ul>
        <li>provide and secure accounts and marketplace features;</li>
        <li>complete seller verification and manage active subscriptions;</li>
        <li>maintain store listing authorization evidence, supplier verification records, community content and messaging records as needed to operate the relevant feature and address lawful claims or reports;</li>
        <li>maintain payment, referral, accounting, and transaction records;</li>
        <li>resolve reports, disputes, and support requests;</li>
        <li>prevent fraud, investigate security incidents, and enforce platform rules; and</li>
        <li>comply with legal or regulatory obligations.</li>
      </ul>
      <p>When information is no longer necessary, we will take reasonable steps to delete, securely dispose of, or de-identify it, subject to lawful retention requirements, unresolved matters, and backup or provider retention cycles. We will periodically review whether retained information is still needed.</p>
    </>
  },
  {
    id: "privacy-rights",
    title: "Your Data Privacy Rights and Choices",
    body: <>
      <p>Subject to the conditions and exceptions under applicable law, you may have the right to:</p>
      <ul>
        <li>be informed about the collection and processing of your personal information;</li>
        <li>request reasonable access to your personal information;</li>
        <li>request correction of inaccurate or incomplete information;</li>
        <li>request erasure or blocking where the legal requirements are met;</li>
        <li>object to processing or withdraw consent where applicable;</li>
        <li>request data portability where the legal conditions apply; and</li>
        <li>be informed of and seek remedies for damages arising from inaccurate, incomplete, outdated, false, unlawfully obtained, or unauthorized use of personal information, as provided by law.</li>
      </ul>
      <p>To exercise a right, contact us through the official <Link href="/support">Support page</Link> and identify the privacy request. We may ask for reasonable information to verify your identity and protect the account holder. We will review and respond in accordance with applicable law. Some requests may be limited where information must be retained for legal, security, fraud-prevention, accounting, or dispute-resolution purposes.</p>
      <p>You may also lodge a complaint with the National Privacy Commission (NPC), subject to its procedures and applicable law.</p>
    </>
  },
  {
    id: "data-breach",
    title: "Data Breach and Incident Response",
    body: <>
      <p>If we become aware of a suspected personal data breach, we will take reasonable steps to assess and contain the incident, secure affected systems, investigate what happened, and prevent further unauthorized access or disclosure.</p>
      <p>Where notification is required under the Data Privacy Act, its implementing rules, and applicable National Privacy Commission issuances, we will notify the NPC and affected data subjects within the applicable requirements and timeframes. Notifications will provide information required by law, which may include the nature of the incident, the information affected, steps taken, and recommended protective measures.</p>
      <p>Users should report suspected account compromise or exposure of personal information through the official Support page as soon as possible.</p>
    </>
  },
  {
    id: "account-deletion",
    title: "Account Deletion",
    body: <>
      <p>You may request deletion of your SOLE MARKET PH account and associated personal information through the process described on our <Link href="/account-deletion">Account Deletion page</Link> or by contacting Support. We may need to verify that the request comes from the account holder.</p>
      <p>After a verified request, we will delete or de-identify information where appropriate and technically feasible. Some subscription, payment, referral, moderation, security, or dispute records may be retained where required or permitted by law or where reasonably necessary for legitimate security and dispute-resolution purposes. Backup copies may remain until they expire under the applicable backup cycle.</p>
      <p>Deleting your SOLE MARKET PH account does not delete information independently held by third-party messaging or social media services, banks, e-wallet providers, or other independent service providers. You may need to contact those providers separately.</p>
    </>
  },
  {
    id: "children",
    title: "Children's Privacy",
    body: <>
      <p>SOLE MARKET PH is a general marketplace and is not designed to knowingly collect personal information from children without the authorization required by applicable law. If you believe a child has provided personal information inappropriately, contact us through Support. We will review the report and take reasonable steps, which may include deleting or restricting the information where appropriate and legally permitted.</p>
    </>
  },
  {
    id: "policy-changes",
    title: "Changes to This Privacy Policy",
    body: <>
      <p>We may revise this Policy when our features, data practices, service providers, or legal requirements change. The current version will be published on this page with its effective or last-updated date. Where a change materially affects how personal information is processed, we will provide notice through an appropriate platform channel or seek consent where required by law.</p>
      <p>Please review this page periodically so you understand the current practices.</p>
    </>
  },
  {
    id: "contact-dpo",
    title: "Contact Us and Data Protection Officer",
    body: <>
      <p>For privacy questions, requests to exercise your rights, or concerns about how your personal information is handled, please use the official <Link href="/support">SOLE MARKET PH Support page</Link> and identify your message as a privacy request.</p>
      <p>The platform operator&apos;s full registered legal name, business address, dedicated privacy email address, and the name or official contact details of its Data Protection Officer (DPO) must be clearly published here once confirmed. We have not inserted a guessed name, address, email, or phone number. These details should be completed and monitored before the policy is treated as final for public or app-store use.</p>
      <p>You may also contact the National Privacy Commission through its official channels if you wish to raise a concern or complaint under applicable law.</p>
    </>
  }
];

export default function PrivacyPolicyPage() {
  return (
    <main className="privacy-page">
      <div className="privacy-shell">
        <nav className="privacy-nav" aria-label="Page navigation">
          <Link href="/" className="privacy-back">← <span>SOLE MARKET PH</span></Link>
          <span className="privacy-nav-label">POLICIES &amp; LEGAL</span>
        </nav>

        <header className="privacy-hero">
          <div className="privacy-eyebrow"><span className="privacy-eyebrow-mark" /> LEGAL &amp; PRIVACY</div>
          <h1>Privacy Policy</h1>
          <p className="privacy-intro">How SOLE MARKET PH collects, uses, protects, stores, and manages your personal information.</p>
          <div className="privacy-effective">
            <span className="privacy-effective-icon">▦</span>
            <span><small>LAST UPDATED</small><strong>January 1, 2027</strong></span>
          </div>
          <div className="privacy-hero-glow" aria-hidden="true" />
        </header>

        <div className="privacy-content-layout">
          <aside className="privacy-aside">
            <div className="privacy-aside-card">
              <span className="privacy-aside-kicker">IN THIS POLICY</span>
              <strong>{sections.length} sections</strong>
              <p>How we handle information across the SOLE MARKET PH marketplace.</p>
              <div className="privacy-aside-rule" />
              <nav aria-label="Privacy Policy sections" className="privacy-section-nav">
                {sections.map((section, index) => (
                  <a key={section.id} href={`#${section.id}`}>{String(index + 1).padStart(2, "0")} · {section.title}</a>
                ))}
              </nav>
              <div className="privacy-aside-rule" />
              <span className="privacy-aside-foot">SOLE MARKET PH</span>
            </div>
          </aside>

          <article className="privacy-article">
            <section className="privacy-section privacy-overview" id="overview">
              <div className="privacy-section-number">00</div>
              <div className="privacy-section-body">
                <h2>Overview</h2>
                <div className="privacy-prose">
                  <p>This Privacy Policy explains how SOLE MARKET PH (the “Platform,” “we,” “us,” or “our”) handles personal information when you visit or use our website, create an account, browse or publish listings, contact sellers, apply for verification, use Discovery, Supplier Hub, Sole Room, Sole Talk, optional search or location features, subscriptions or referrals, or contact Support.</p>
                  <p>We aim to handle personal information in accordance with the Philippine Data Privacy Act of 2012 (Republic Act No. 10173), its Implementing Rules and Regulations, and applicable issuances of the National Privacy Commission.</p>
                </div>
              </div>
            </section>
            {sections.map((section, index) => (
              <section key={section.id} id={section.id} className="privacy-section">
                <div className="privacy-section-number">{String(index + 1).padStart(2, "0")}</div>
                <div className="privacy-section-body">
                  <h2>{index + 1}. {section.title}</h2>
                  <div className="privacy-prose">{section.body}</div>
                </div>
              </section>
            ))}
          </article>
        </div>

        <footer className="privacy-footer">
          <span>SOLE MARKET PH</span>
          <span><Link href="/terms-of-service">Terms of Use</Link> · <Link href="/support">Support</Link></span>
        </footer>
      </div>
    </main>
  );
}
