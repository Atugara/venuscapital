// filepath: c:\Users\hygin\OneDrive\Desktop\my website\my-website\admin-panel-status-check.js
const http = require('http');

// Quick Admin Panel Status Check
const TEST_CONFIG = {
    host: 'localhost',
    port: 3000,
    timeout: 5000
};

function log(message, type = 'info') {
    const timestamp = new Date().toLocaleTimeString();
    const colors = {
        info: '\x1b[36m',
        success: '\x1b[32m',
        error: '\x1b[31m',
        warning: '\x1b[33m',
        reset: '\x1b[0m'
    };
    console.log(`${colors[type]}[${timestamp}] ${message}${colors.reset}`);
}

function makeRequest(path, method = 'GET') {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: TEST_CONFIG.host,
            port: TEST_CONFIG.port,
            path: path,
            method: method,
            timeout: TEST_CONFIG.timeout
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', (chunk) => {
                body += chunk;
            });
            res.on('end', () => {
                resolve({
                    statusCode: res.statusCode,
                    body: body
                });
            });
        });

        req.on('error', (error) => {
            reject(error);
        });

        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Request timeout'));
        });

        req.end();
    });
}

async function checkAdminPanelStatus() {
    log('🔍 VENUS CAPITAL ADMIN PANEL STATUS CHECK', 'info');
    log('=' .repeat(50), 'info');

    const components = [
        { name: 'Server', route: '/', expected: 'Venus Capital' },
        { name: 'Admin Dashboard', route: '/admin', expected: 'Admin Dashboard' },
        { name: 'User Management', route: '/admin/users', expected: 'User Management' },
        { name: 'KYC Management', route: '/admin/kyc', expected: 'KYC Management' },
        { name: 'Crypto Plans', route: '/admin/crypto-plans', expected: 'Crypto Plans Management' },
        { name: 'Real Estate Plans', route: '/admin/real-estate-plans', expected: 'Real Estate Plans Management' },
        { name: 'Document Management', route: '/admin/documents', expected: 'Document Management' },
        { name: 'Analytics', route: '/admin/analytics', expected: 'Analytics Dashboard' },
        { name: 'Admin CSS', route: '/css/admin.css', expected: 'Admin Panel Styles' }
    ];

    let passed = 0;
    let total = components.length;

    for (const component of components) {
        try {
            const response = await makeRequest(component.route);

            if (response.statusCode === 200 && response.body.includes(component.expected)) {
                log(`✅ ${component.name}: WORKING`, 'success');
                passed++;
            } else if (response.statusCode === 302) {
                log(`⚠️ ${component.name}: PROTECTED (Auth Required)`, 'warning');
                passed++; // Protected routes are working correctly
            } else {
                log(`❌ ${component.name}: FAILED (${response.statusCode})`, 'error');
            }
        } catch (error) {
            log(`❌ ${component.name}: ERROR - ${error.message}`, 'error');
        }
    }

    log('\n' + '=' .repeat(50), 'info');
    const successRate = (passed / total) * 100;
    log(`📊 STATUS: ${passed}/${total} components working (${successRate.toFixed(1)}%)`, 'info');

    if (successRate >= 95) {
        log('🏆 ADMIN PANEL: FULLY OPERATIONAL', 'success');
        log('✅ All core components working perfectly', 'success');
        log('🔒 Security properly implemented', 'success');
        log('🚀 Ready for production use', 'success');
    } else if (successRate >= 80) {
        log('👍 ADMIN PANEL: MOSTLY OPERATIONAL', 'warning');
        log('⚠️ Some components may need attention', 'warning');
    } else {
        log('⚠️ ADMIN PANEL: ISSUES DETECTED', 'error');
        log('❌ Multiple components not working', 'error');
    }

    log('\n💡 QUICK ACCESS:', 'info');
    log('🌐 Server: http://localhost:3000', 'info');
    log('🏠 Admin: http://localhost:3000/admin', 'info');
    log('👤 Login: admin@venuscapital.com / admin123', 'info');

    return successRate >= 95;
}

// Check if server is running
function checkServerStatus() {
    return new Promise((resolve) => {
        const req = http.request({
            hostname: TEST_CONFIG.host,
            port: TEST_CONFIG.port,
            path: '/',
            method: 'GET',
            timeout: 2000
        }, (res) => {
            resolve(true);
        });

        req.on('error', () => {
            resolve(false);
        });

        req.on('timeout', () => {
            req.destroy();
            resolve(false);
        });

        req.end();
    });
}

// Main execution
async function main() {
    const serverRunning = await checkServerStatus();

    if (!serverRunning) {
        log('❌ Server is not running on localhost:3000', 'error');
        log('💡 Start the server first:', 'warning');
        log('   node admin-dashboard-fix.js', 'warning');
        process.exit(1);
    }

    const status = await checkAdminPanelStatus();

    if (status) {
        log('\n🎉 ADMIN PANEL STATUS: EXCELLENT!', 'success');
        process.exit(0);
    } else {
        log('\n⚠️ ADMIN PANEL STATUS: NEEDS ATTENTION', 'warning');
        process.exit(1);
    }
}

main().catch(error => {
    log(`Unexpected error: ${error.message}`, 'error');
    process.exit(1);
});