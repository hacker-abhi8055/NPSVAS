// backend/utils/ipScanner.js
const net = require('net');
const { promisify } = require('util');

/**
 * Real Network IP Scanner — Performs actual TCP port scanning
 * Detects open ports and generates security risk assessments
 */
class IPScanner {
  constructor() {
    this.scanTimeout = 3000; // 3 second timeout per port
    this.connectionTimeout = 1500; // 1.5 second timeout for socket connection
    this.bannerTimeout = 1000; // 1 second for banner reading
  }

  // ── Port-to-Service Mapping ──────────────────────────────────
  getServiceMapping() {
    return {
      20: { service: 'FTP-DATA', protocol: 'File Transfer Protocol Data' },
      21: { service: 'FTP', protocol: 'File Transfer Protocol' },
      22: { service: 'SSH', protocol: 'Secure Shell' },
      23: { service: 'TELNET', protocol: 'Telnet' },
      25: { service: 'SMTP', protocol: 'Simple Mail Transfer Protocol' },
      53: { service: 'DNS', protocol: 'Domain Name System' },
      67: { service: 'DHCP', protocol: 'Dynamic Host Configuration Protocol' },
      68: { service: 'DHCP', protocol: 'Dynamic Host Configuration Protocol' },
      69: { service: 'TFTP', protocol: 'Trivial File Transfer Protocol' },
      80: { service: 'HTTP', protocol: 'HyperText Transfer Protocol' },
      110: { service: 'POP3', protocol: 'Post Office Protocol 3' },
      111: { service: 'RPC', protocol: 'Remote Procedure Call' },
      123: { service: 'NTP', protocol: 'Network Time Protocol' },
      135: { service: 'MSRPC', protocol: 'Microsoft Remote Procedure Call' },
      137: { service: 'NetBIOS-NS', protocol: 'NetBIOS Name Service' },
      138: { service: 'NetBIOS-DGM', protocol: 'NetBIOS Datagram Service' },
      139: { service: 'NetBIOS-SSN', protocol: 'NetBIOS Session Service' },
      143: { service: 'IMAP', protocol: 'Internet Message Access Protocol' },
      161: { service: 'SNMP', protocol: 'Simple Network Management Protocol' },
      389: { service: 'LDAP', protocol: 'Lightweight Directory Access Protocol' },
      443: { service: 'HTTPS', protocol: 'HTTP Secure' },
      445: { service: 'SMB', protocol: 'Server Message Block' },
      465: { service: 'SMTPS', protocol: 'SMTP Secure' },
      514: { service: 'RSH', protocol: 'Remote Shell' },
      587: { service: 'SMTP', protocol: 'Submission Mail Protocol' },
      636: { service: 'LDAPS', protocol: 'LDAP Secure' },
      873: { service: 'RSYNC', protocol: 'Rsync' },
      993: { service: 'IMAPS', protocol: 'IMAP Secure' },
      995: { service: 'POP3S', protocol: 'POP3 Secure' },
      1433: { service: 'MSSQL', protocol: 'Microsoft SQL Server' },
      1521: { service: 'ORACLE', protocol: 'Oracle Database' },
      1723: { service: 'PPTP', protocol: 'Point-to-Point Tunneling Protocol' },
      2049: { service: 'NFS', protocol: 'Network File System' },
      3306: { service: 'MySQL', protocol: 'MySQL Database' },
      3389: { service: 'RDP', protocol: 'Remote Desktop Protocol' },
      5060: { service: 'SIP', protocol: 'Session Initiation Protocol' },
      5432: { service: 'PostgreSQL', protocol: 'PostgreSQL Database' },
      5900: { service: 'VNC', protocol: 'Virtual Network Computing' },
      5985: { service: 'WinRM', protocol: 'Windows Remote Management' },
      6379: { service: 'Redis', protocol: 'Redis Database' },
      8080: { service: 'HTTP-ALT', protocol: 'HTTP Alternative' },
      8443: { service: 'HTTPS-ALT', protocol: 'HTTPS Alternative' },
      9000: { service: 'HTTP-ALT2', protocol: 'HTTP Alternative 2' },
    };
  }

  // ── Risk Assessment Database ─────────────────────────────────
  getRiskAssessment(port, service) {
    const riskMatrix = {
      20: {
        riskLevel: 'High',
        description: 'FTP-DATA service detected — unencrypted file transfer data channel',
        whyDangerous: 'FTP data channel transmits files in plaintext. Vulnerable to interception and modification.',
        attackerImpact: 'Data exfiltration, file tampering, credential theft via related control channel',
        howToSecure: 'Use SFTP or FTPS. Restrict FTP access. Implement network encryption.',
        cvss: 7.0,
        severity: 'HIGH',
      },
      21: {
        riskLevel: 'High',
        description: 'FTP service detected — unencrypted file transfer protocol',
        whyDangerous: 'FTP transmits credentials in plaintext. Attackers can intercept usernames and passwords.',
        attackerImpact: 'Complete credential theft, unauthorized file access, lateral movement, data exfiltration',
        howToSecure: 'Disable FTP. Use SFTP (SSH) or FTPS instead. Restrict access to trusted IPs. Implement network segmentation.',
        cvss: 7.5,
        severity: 'HIGH',
      },
      22: {
        riskLevel: 'Medium',
        description: 'SSH service detected — secure shell for remote administration',
        whyDangerous: 'SSH is inherently secure but vulnerable to brute force attacks, weak keys, and zero-day exploits (e.g., CVE-2024-6387 regreSSHion).',
        attackerImpact: 'Unauthorized remote access, privilege escalation, complete system compromise, persistent backdoor installation',
        howToSecure: 'Enforce key-based auth only. Disable password login. Run on non-standard port. Keep OpenSSH updated. Use fail2ban for rate limiting. Restrict source IPs via firewall.',
        cvss: 6.5,
        severity: 'MEDIUM',
      },
      23: {
        riskLevel: 'Critical',
        description: 'TELNET service detected — unencrypted remote shell',
        whyDangerous: 'TELNET sends all data including credentials in plaintext. Extremely outdated and dangerous protocol.',
        attackerImpact: 'Complete credential compromise, full remote system control, data interception, network pivot point',
        howToSecure: 'DISABLE IMMEDIATELY. Replace with SSH. Remove telnetd package completely. Monitor for legacy systems still using it.',
        cvss: 9.8,
        severity: 'CRITICAL',
      },
      25: {
        riskLevel: 'High',
        description: 'SMTP service detected — mail transfer service',
        whyDangerous: 'Open SMTP (mail relay) allows spam sending, phishing campaigns, and credential attacks. Can be abused for reconnaissance.',
        attackerImpact: 'Spam relay abuse, phishing vector, information gathering, potential RCE via mail format bombs or buffer overflows',
        howToSecure: 'Implement strict access controls. Disable open relay (verify RELAYDOMAINS). Use authentication (SMTP-AUTH). Monitor mail logs. Deploy mail filtering.',
        cvss: 7.2,
        severity: 'HIGH',
      },
      53: {
        riskLevel: 'Medium',
        description: 'DNS service detected — domain name resolution',
        whyDangerous: 'DNS can be exploited for reconnaissance, DNS amplification DDoS, cache poisoning, and exfiltration channels.',
        attackerImpact: 'Network reconnaissance, traffic redirection, DDoS amplification, data exfiltration over DNS tunnels',
        howToSecure: 'Restrict DNS to trusted networks. Implement DNSSEC. Update bind/DNS server software. Disable zone transfers. Monitor DNS queries.',
        cvss: 5.3,
        severity: 'MEDIUM',
      },
      67: {
        riskLevel: 'Medium',
        description: 'DHCP service detected — dynamic IP assignment',
        whyDangerous: 'DHCP can be exploited for rogue DHCP attacks, IP exhaustion, or man-in-the-middle.',
        attackerImpact: 'Network disruption, MITM attacks, unauthorized IP assignment',
        howToSecure: 'Implement DHCP snooping. Use DHCP reservations. Segment network. Monitor DHCP logs.',
        cvss: 5.5,
        severity: 'MEDIUM',
      },
      68: {
        riskLevel: 'Medium',
        description: 'DHCP client detected — dynamic IP assignment',
        whyDangerous: 'DHCP client can be targeted for IP spoofing or denial of service.',
        attackerImpact: 'IP exhaustion, network disruption',
        howToSecure: 'Use static IP where possible. Implement DHCP snooping.',
        cvss: 4.5,
        severity: 'MEDIUM',
      },
      69: {
        riskLevel: 'High',
        description: 'TFTP service detected — trivial file transfer',
        whyDangerous: 'TFTP has no authentication or encryption. Vulnerable to file disclosure and modification.',
        attackerImpact: 'Configuration file theft, firmware modification, unauthorized file access',
        howToSecure: 'Disable TFTP if not needed. Use secure alternatives. Restrict access.',
        cvss: 7.0,
        severity: 'HIGH',
      },
      80: {
        riskLevel: 'Medium',
        description: 'HTTP service detected — unencrypted web service',
        whyDangerous: 'HTTP transmits data in plaintext. No confidentiality or integrity protection. Vulnerable to MITM, credential theft, and malware injection.',
        attackerImpact: 'Session hijacking, credential theft, malware injection, website defacement, sensitive data interception',
        howToSecure: 'Redirect all HTTP to HTTPS. Implement HSTS headers. Use valid SSL/TLS certificates. Keep web server patched. Disable unnecessary HTTP methods.',
        cvss: 5.8,
        severity: 'MEDIUM',
      },
      110: {
        riskLevel: 'High',
        description: 'POP3 service detected — unencrypted email retrieval',
        whyDangerous: 'POP3 transmits credentials and email in plaintext. No encryption or integrity protection.',
        attackerImpact: 'Email credential theft, email content interception, private message exfiltration, account takeover',
        howToSecure: 'Use POP3S (encrypted) only. Enforce TLS/SSL. Disable unencrypted POP3 (port 110). Implement app passwords. Use MFA.',
        cvss: 7.1,
        severity: 'HIGH',
      },
      111: {
        riskLevel: 'Medium',
        description: 'RPC service detected — remote procedure call',
        whyDangerous: 'RPC can be exploited for remote code execution or information disclosure.',
        attackerImpact: 'Remote code execution, service enumeration',
        howToSecure: 'Restrict RPC access. Use firewalls. Keep services patched.',
        cvss: 6.0,
        severity: 'MEDIUM',
      },
      123: {
        riskLevel: 'Low',
        description: 'NTP service detected — network time protocol',
        whyDangerous: 'NTP can be used for DDoS amplification or time-based attacks.',
        attackerImpact: 'DDoS amplification, time manipulation',
        howToSecure: 'Restrict NTP to trusted sources. Use NTPsec. Monitor NTP traffic.',
        cvss: 4.0,
        severity: 'LOW',
      },
      135: {
        riskLevel: 'High',
        description: 'MSRPC service detected — Microsoft RPC',
        whyDangerous: 'MSRPC is vulnerable to remote code execution exploits.',
        attackerImpact: 'Remote code execution, system compromise',
        howToSecure: 'Disable unnecessary RPC services. Use firewalls. Keep Windows patched.',
        cvss: 7.5,
        severity: 'HIGH',
      },
      137: {
        riskLevel: 'Medium',
        description: 'NetBIOS-NS service detected — NetBIOS name service',
        whyDangerous: 'NetBIOS allows network enumeration and can facilitate SMB attacks.',
        attackerImpact: 'Network enumeration, lateral movement',
        howToSecure: 'Disable NetBIOS. Use firewalls. Implement segmentation.',
        cvss: 5.5,
        severity: 'MEDIUM',
      },
      138: {
        riskLevel: 'Medium',
        description: 'NetBIOS-DGM service detected — NetBIOS datagram',
        whyDangerous: 'NetBIOS datagram service can be exploited for spoofing.',
        attackerImpact: 'Network spoofing, enumeration',
        howToSecure: 'Disable NetBIOS. Use firewalls.',
        cvss: 5.0,
        severity: 'MEDIUM',
      },
      139: {
        riskLevel: 'High',
        description: 'NetBIOS-SSN service detected — NetBIOS session',
        whyDangerous: 'NetBIOS allows network enumeration, lateral movement, and can facilitate SMB attacks. Often indicator of unpatched Windows systems.',
        attackerImpact: 'Network share enumeration, SMB relay attacks, lateral movement, workgroup password cracking, sensitive data access',
        howToSecure: 'Disable NetBIOS over TCP/IP if not needed. Block ports 137-139 at firewall. Implement network segmentation. Use Kerberos instead of NTLM.',
        cvss: 7.4,
        severity: 'HIGH',
      },
      143: {
        riskLevel: 'High',
        description: 'IMAP service detected — unencrypted email protocol',
        whyDangerous: 'IMAP transmits credentials and emails in plaintext without encryption.',
        attackerImpact: 'Email account compromise, credential theft, private communication interception, unauthorized email access',
        howToSecure: 'Use IMAPS (encrypted) only. Enforce TLS/SSL. Disable unencrypted IMAP. Require strong passwords. Enable MFA.',
        cvss: 7.1,
        severity: 'HIGH',
      },
      161: {
        riskLevel: 'High',
        description: 'SNMP service detected — network management',
        whyDangerous: 'SNMP often uses default community strings and can leak sensitive information.',
        attackerImpact: 'Information disclosure, network enumeration, configuration theft',
        howToSecure: 'Use SNMPv3 with encryption. Change default community strings. Restrict access.',
        cvss: 7.0,
        severity: 'HIGH',
      },
      389: {
        riskLevel: 'Medium',
        description: 'LDAP service detected — directory access',
        whyDangerous: 'LDAP can be exploited for information disclosure or injection attacks.',
        attackerImpact: 'User enumeration, credential theft',
        howToSecure: 'Use LDAPS. Implement access controls. Monitor LDAP queries.',
        cvss: 5.5,
        severity: 'MEDIUM',
      },
      443: {
        riskLevel: 'Low',
        description: 'HTTPS service detected — encrypted web service',
        whyDangerous: 'HTTPS is secure by design. Risks are typically application-layer vulnerabilities, weak certificates, or misconfiguration.',
        attackerImpact: 'Application exploits (XSS, SQLi), certificate validation bypass, cryptographic weaknesses, API vulnerabilities',
        howToSecure: 'Use strong ciphers (TLS 1.2+). Implement HSTS. Regular security audits. Keep web framework patched. Use WAF for protection.',
        cvss: 3.0,
        severity: 'LOW',
      },
      445: {
        riskLevel: 'Critical',
        description: 'SMB service detected — Windows file sharing protocol',
        whyDangerous: 'SMB is frequently exploited. Vulnerable to ransomware (WannaCry, NotPetya), lateral movement, credential relay attacks.',
        attackerImpact: 'Ransomware execution, complete file system compromise, lateral network movement, credential dumping, persistent access',
        howToSecure: 'Never expose SMB to internet. Disable SMBv1 completely. Update Windows immediately. Use VPN for remote access. Implement network segmentation.',
        cvss: 9.8,
        severity: 'CRITICAL',
      },
      465: {
        riskLevel: 'Low',
        description: 'SMTPS service detected — encrypted SMTP',
        whyDangerous: 'Generally secure, but misconfigurations can occur.',
        attackerImpact: 'Limited if properly configured',
        howToSecure: 'Ensure proper TLS configuration. Monitor mail traffic.',
        cvss: 3.5,
        severity: 'LOW',
      },
      514: {
        riskLevel: 'High',
        description: 'RSH service detected — remote shell',
        whyDangerous: 'RSH has no encryption and weak authentication.',
        attackerImpact: 'Unauthorized remote execution, credential theft',
        howToSecure: 'Disable RSH. Use SSH instead.',
        cvss: 8.0,
        severity: 'HIGH',
      },
      587: {
        riskLevel: 'Low',
        description: 'SMTP submission service detected',
        whyDangerous: 'Generally secure for mail submission.',
        attackerImpact: 'Spam if misconfigured',
        howToSecure: 'Require authentication. Use TLS.',
        cvss: 4.0,
        severity: 'LOW',
      },
      636: {
        riskLevel: 'Low',
        description: 'LDAPS service detected — encrypted LDAP',
        whyDangerous: 'Secure by default.',
        attackerImpact: 'Limited',
        howToSecure: 'Maintain proper configuration.',
        cvss: 3.0,
        severity: 'LOW',
      },
      873: {
        riskLevel: 'Medium',
        description: 'RSYNC service detected — file synchronization',
        whyDangerous: 'Can be exploited for unauthorized file access.',
        attackerImpact: 'Data exfiltration, file modification',
        howToSecure: 'Restrict access. Use authentication.',
        cvss: 6.0,
        severity: 'MEDIUM',
      },
      993: {
        riskLevel: 'Low',
        description: 'IMAPS service detected — encrypted IMAP',
        whyDangerous: 'Secure by default.',
        attackerImpact: 'Limited',
        howToSecure: 'Maintain TLS configuration.',
        cvss: 3.0,
        severity: 'LOW',
      },
      995: {
        riskLevel: 'Low',
        description: 'POP3S service detected — encrypted POP3',
        whyDangerous: 'Secure by default.',
        attackerImpact: 'Limited',
        howToSecure: 'Maintain TLS configuration.',
        cvss: 3.0,
        severity: 'LOW',
      },
      1433: {
        riskLevel: 'Critical',
        description: 'MSSQL service detected — Microsoft SQL Server',
        whyDangerous: 'SQL Server can be exploited for injection attacks, buffer overflows.',
        attackerImpact: 'Data theft, remote code execution',
        howToSecure: 'Restrict access. Use strong passwords. Keep patched.',
        cvss: 9.0,
        severity: 'CRITICAL',
      },
      1521: {
        riskLevel: 'Critical',
        description: 'Oracle service detected — Oracle Database',
        whyDangerous: 'Oracle databases are high-value targets for data theft.',
        attackerImpact: 'Data breach, system compromise',
        howToSecure: 'Restrict access. Use encryption. Keep updated.',
        cvss: 9.0,
        severity: 'CRITICAL',
      },
      1723: {
        riskLevel: 'High',
        description: 'PPTP service detected — VPN protocol',
        whyDangerous: 'PPTP has known vulnerabilities and weak encryption.',
        attackerImpact: 'Credential theft, MITM attacks',
        howToSecure: 'Use modern VPN protocols like IKEv2 or WireGuard.',
        cvss: 7.5,
        severity: 'HIGH',
      },
      2049: {
        riskLevel: 'High',
        description: 'NFS service detected — network file system',
        whyDangerous: 'NFS can allow unauthorized file access if misconfigured.',
        attackerImpact: 'Data theft, file system compromise',
        howToSecure: 'Restrict exports. Use Kerberos authentication.',
        cvss: 7.0,
        severity: 'HIGH',
      },
      3306: {
        riskLevel: 'Critical',
        description: 'MySQL service detected — MySQL database',
        whyDangerous: 'MySQL can be exploited for SQL injection, data theft.',
        attackerImpact: 'Data breach, remote code execution',
        howToSecure: 'Restrict access. Use strong passwords. Keep patched.',
        cvss: 8.5,
        severity: 'CRITICAL',
      },
      3389: {
        riskLevel: 'Critical',
        description: 'RDP service detected — Remote Desktop Protocol',
        whyDangerous: 'RDP exposed to internet is heavily targeted. Vulnerable to brute force, credential guessing, and RDP exploits (e.g., BlueKeep).',
        attackerImpact: 'Direct system compromise, complete remote access, data theft, ransomware deployment, lateral movement staging point',
        howToSecure: 'NEVER expose RDP to internet. Use VPN + RDP. Enforce NLA (Network Level Auth). Disable if not needed. Use RDP gateway behind firewall.',
        cvss: 9.9,
        severity: 'CRITICAL',
      },
      5060: {
        riskLevel: 'Medium',
        description: 'SIP service detected — VoIP protocol',
        whyDangerous: 'SIP can be exploited for eavesdropping or call hijacking.',
        attackerImpact: 'Communication interception, call manipulation',
        howToSecure: 'Use SRTP. Implement authentication.',
        cvss: 5.5,
        severity: 'MEDIUM',
      },
      5432: {
        riskLevel: 'Critical',
        description: 'PostgreSQL service detected — PostgreSQL database',
        whyDangerous: 'PostgreSQL can be exploited for data theft or injection.',
        attackerImpact: 'Data breach, remote execution',
        howToSecure: 'Restrict access. Use strong auth. Keep updated.',
        cvss: 8.5,
        severity: 'CRITICAL',
      },
      5900: {
        riskLevel: 'High',
        description: 'VNC service detected — remote desktop',
        whyDangerous: 'VNC often lacks encryption and authentication.',
        attackerImpact: 'Unauthorized remote access, screen spying',
        howToSecure: 'Use encrypted VNC. Require strong passwords.',
        cvss: 7.5,
        severity: 'HIGH',
      },
      5985: {
        riskLevel: 'Medium',
        description: 'WinRM service detected — Windows remote management',
        whyDangerous: 'WinRM can be exploited for remote code execution.',
        attackerImpact: 'Remote administration compromise',
        howToSecure: 'Restrict access. Use HTTPS. Enable authentication.',
        cvss: 6.5,
        severity: 'MEDIUM',
      },
      6379: {
        riskLevel: 'Critical',
        description: 'Redis service detected — Redis database',
        whyDangerous: 'Redis often runs without authentication and can be exploited.',
        attackerImpact: 'Data theft, remote code execution',
        howToSecure: 'Require authentication. Restrict access.',
        cvss: 9.0,
        severity: 'CRITICAL',
      },
      8080: {
        riskLevel: 'Medium',
        description: 'HTTP-ALT service detected — alternative HTTP port',
        whyDangerous: 'Similar to port 80, unencrypted web traffic.',
        attackerImpact: 'Data interception, injection attacks',
        howToSecure: 'Use HTTPS on alternative ports. Implement security headers.',
        cvss: 5.5,
        severity: 'MEDIUM',
      },
      8443: {
        riskLevel: 'Low',
        description: 'HTTPS-ALT service detected — alternative HTTPS port',
        whyDangerous: 'Generally secure, but check configuration.',
        attackerImpact: 'Application vulnerabilities',
        howToSecure: 'Maintain proper TLS configuration.',
        cvss: 3.5,
        severity: 'LOW',
      },
      9000: {
        riskLevel: 'Medium',
        description: 'HTTP-ALT2 service detected — alternative HTTP port',
        whyDangerous: 'Unencrypted web traffic on non-standard port.',
        attackerImpact: 'Data interception',
        howToSecure: 'Use encryption. Restrict access.',
        cvss: 5.0,
        severity: 'MEDIUM',
      },
    };

    return riskMatrix[port] || {
      riskLevel: 'Medium',
      description: `Service on port ${port}`,
      whyDangerous: 'Unknown service. Requires manual verification.',
      attackerImpact: 'Depends on service type. Could be reconnaissance point or exploitation vector.',
      howToSecure: 'Identify service type. Verify necessity. Keep updated. Apply principle of least privilege.',
      cvss: 5.0,
      severity: 'MEDIUM',
    };
  }

  // ── Strict IPv4 Validation ───────────────────────────────────
  validateIPv4(ip) {
    if (typeof ip !== 'string') return false;

    // Remove whitespace
    ip = ip.trim();

    // Check format: xxx.xxx.xxx.xxx
    const parts = ip.split('.');
    if (parts.length !== 4) return false;

    // Each part must be 0-255
    for (const part of parts) {
      // No empty strings, leading zeros (except "0"), or non-numeric
      if (!/^\d+$/.test(part) || part.length > 3 || part.length === 0) {
        return false;
      }

      const num = parseInt(part, 10);
      if (num < 0 || num > 255) return false;

      // Reject leading zeros (e.g., "01", "001") except "0"
      if (part.length > 1 && part[0] === '0') return false;
    }

    return true;
  }

  // ── TCP Port Scanner (Real socket connection) ────────────────
  async checkPort(host, port) {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let isConnected = false;

      const timer = setTimeout(() => {
        socket.destroy();
        resolve({ port, open: false, error: 'timeout' });
      }, this.connectionTimeout);

      socket.on('connect', () => {
        isConnected = true;
        clearTimeout(timer);
        socket.destroy();
        resolve({ port, open: true, error: null });
      });

      socket.on('error', (err) => {
        clearTimeout(timer);
        resolve({ port, open: false, error: err.code });
      });

      socket.on('timeout', () => {
        socket.destroy();
        resolve({ port, open: false, error: 'timeout' });
      });

      socket.connect(port, host, () => {});
      socket.setTimeout(this.connectionTimeout);
    });
  }

  // ── Parallel Port Scanner ────────────────────────────────────
  async scanPorts(host, ports = [21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 3389]) {
    if (!this.validateIPv4(host)) {
      throw new Error(`Invalid IPv4 format: ${host}`);
    }

    const results = [];

    // Scan ports in parallel (all at once)
    const scanPromises = ports.map((port) => this.checkPort(host, port));
    const scanResults = await Promise.all(scanPromises);

    for (const result of scanResults) {
      if (result.open) {
        results.push({
          port: result.port,
          open: true,
        });
      }
    }

    return results.sort((a, b) => a.port - b.port);
  }

  // ── Generate Findings from Open Ports ────────────────────────
  generateFindings(openPorts) {
    const findings = [];
    const serviceMap = this.getServiceMapping();

    for (const port of openPorts) {
      const serviceInfo = serviceMap[port.port] || { service: 'Unknown', protocol: '' };
      const riskData = this.getRiskAssessment(port.port, serviceInfo.service);

      findings.push({
        port: port.port,
        service: serviceInfo.service,
        protocol: serviceInfo.protocol,
        riskLevel: riskData.riskLevel,
        severity: riskData.severity,
        cvss: riskData.cvss,
        description: riskData.description,
        whyDangerous: riskData.whyDangerous,
        attackerImpact: riskData.attackerImpact,
        howToSecure: riskData.howToSecure,
      });
    }

    return findings;
  }

  // ── Calculate Overall Risk ───────────────────────────────────
  calculateOverallRisk(findings) {
    if (findings.length === 0) return 'Low';

    const severities = findings.map((f) => f.severity);

    if (severities.includes('CRITICAL')) return 'Critical';
    if (severities.includes('HIGH')) return 'High';
    if (severities.includes('MEDIUM')) return 'Medium';
    return 'Low';
  }

  // ── Main Scan Function ───────────────────────────────────────
  async scan(targetIP, ports = [21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 3389]) {
    if (!this.validateIPv4(targetIP)) {
      throw new Error(`Invalid IPv4 address format: "${targetIP}"`);
    }

    const scanStartTime = Date.now();

    // Perform actual port scanning
    const openPorts = await this.scanPorts(targetIP, ports);

    // Generate security findings
    const findings = this.generateFindings(openPorts);

    // Calculate overall risk
    const overallRisk = this.calculateOverallRisk(findings);

    const scanEndTime = Date.now();
    const scanDurationMs = scanEndTime - scanStartTime;

    return {
      ip: targetIP,
      hostStatus: openPorts.length > 0 ? 'up' : 'down',
      totalOpenPorts: openPorts.length,
      ports: openPorts.map((p) => ({
        port: p.port,
        service:
          this.getServiceMapping()[p.port]?.service || 'Unknown',
      })),
      findings: findings,
      overallRisk: overallRisk,
      scanMetadata: {
        timestamp: new Date().toISOString(),
        durationMs: scanDurationMs,
        portsScanned: ports.length,
        detectionMethod: 'TCP SYN Connect',
        scannerVersion: '1.0.0',
      },
    };
  }
}

module.exports = new IPScanner();
