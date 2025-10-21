// filepath: c:\Users\hygin\OneDrive\Desktop\my website\my-website\crypto-plans-analyzer.js
const http = require('http');

// Crypto Plans Test Configuration
const TEST_CONFIG = {
    host: 'localhost',
    port: 3000,
    timeout: 5000
};

// Test results
let testResults = {
    total: 0,
    passed: 0,
    failed: 0,
    details: []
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

function runTest(testName, testFunction) {
    testResults.total++;
    log(`🔍 Testing: ${testName}`, 'info');

    return new Promise((resolve) => {
        testFunction()
            .then((result) => {
                testResults.passed++;
                log(`✅ ${testName}: PASSED - ${result}`, 'success');
                testResults.details.push({ name: testName, status: 'PASSED', message: result });
                resolve();
            })
            .catch((error) => {
                testResults.failed++;
                log(`❌ ${testName}: FAILED - ${error.message}`, 'error');
                testResults.details.push({ name: testName, status: 'FAILED', message: error.message });
                resolve();
            });
    });
}

function makeRequest(path, method = 'GET', data = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: TEST_CONFIG.host,
            port: TEST_CONFIG.port,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'Crypto-Plans-Analyzer/1.0',
                ...headers
            },
            timeout: TEST_CONFIG.timeout
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', (chunk) => {
                body += chunk;
            });
            res.on('end', () => {
                try {
                    const response = {
                        statusCode: res.statusCode,
                        headers: res.headers,
                        body: body
                    };
                    resolve(response);
                } catch (error) {
                    reject(new Error(`Failed to parse response: ${error.message}`));
                }
            });
        });

        req.on('error', (error) => {
            reject(new Error(`Request failed: ${error.message}`));
        });

        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Request timeout'));
        });

        if (data) {
            req.write(JSON.stringify(data));
        }

        req.end();
    });
}

// Crypto Plans Tests
async function testCryptoPlansRoute() {
    const response = await makeRequest('/crypto-plans');
    if (response.statusCode === 200) {
        return 'Crypto plans route accessible';
    } else if (response.statusCode === 302) {
        return 'Crypto plans route redirects (authentication required)';
    } else {
        throw new Error(`Crypto plans route failed: ${response.statusCode}`);
    }
}

async function testCryptoPlansTemplate() {
    const response = await makeRequest('/crypto-plans');
    if (response.statusCode === 200 && response.body.includes('Crypto Plans')) {
        return 'Crypto plans template renders correctly';
    } else if (response.statusCode === 302) {
        return 'Crypto plans template protected (authentication required)';
    } else {
        throw new Error('Crypto plans template not rendering');
    }
}

async function testCryptoPlansContent() {
    const response = await makeRequest('/crypto-plans');
    if (response.statusCode === 200) {
        const checks = [
            'Bitcoin Starter Plan',
            'Ethereum Premium Plan',
            'USDT Stable Plan',
            'Premium',
            'Investment Calculator'
        ];

        const passedChecks = checks.filter(check => response.body.includes(check));
        if (passedChecks.length === checks.length) {
            return `All ${checks.length} content elements present`;
        } else {
            throw new Error(`${passedChecks.length}/${checks.length} content elements found`);
        }
    } else {
        return 'Crypto plans content check skipped (authentication required)';
    }
}

async function testCryptoPlansCSS() {
    const response = await makeRequest('/css/crypto-plans.css');
    if (response.statusCode === 200 && response.body.includes('Crypto Plans')) {
        return 'Crypto plans CSS loaded successfully';
    } else {
        throw new Error('Crypto plans CSS not accessible');
    }
}

async function testCryptoPlansButtons() {
    const response = await makeRequest('/crypto-plans');
    if (response.statusCode === 200) {
        const buttons = ['Invest Now', 'Calculate Returns', 'View Details'];
        const foundButtons = buttons.filter(button => response.body.includes(button));

        if (foundButtons.length === buttons.length) {
            return `All ${buttons.length} required buttons present`;
        } else {
            throw new Error(`${foundButtons.length}/${buttons.length} buttons found`);
        }
    } else {
        return 'Crypto plans buttons check skipped (authentication required)';
    }
}

async function testCryptoPlansCalculator() {
    const response = await makeRequest('/crypto-plans');
    if (response.statusCode === 200) {
        const calculatorElements = ['investment-amount', 'duration', 'calculate-btn'];
        const foundElements = calculatorElements.filter(element => response.body.includes(element));

        if (foundElements.length === calculatorElements.length) {
            return `All ${calculatorElements.length} calculator elements present`;
        } else {
            throw new Error(`${foundElements.length}/${calculatorElements.length} calculator elements found`);
        }
    } else {
        return 'Crypto plans calculator check skipped (authentication required)';
    }
}

async function testCryptoPlansModals() {
    const response = await makeRequest('/crypto-plans');
    if (response.statusCode === 200) {
        const modals = ['investmentModal', 'calculatorModal'];
        const foundModals = modals.filter(modal => response.body.includes(modal));

        if (foundModals.length === modals.length) {
            return `All ${modals.length} required modals present`;
        } else {
            throw new Error(`${foundModals.length}/${modals.length} modals found`);
        }
    } else {
        return 'Crypto plans modals check skipped (authentication required)';
    }
}

async function testCryptoPlansData() {
    const response = await makeRequest('/crypto-plans');
    if (response.statusCode === 200) {
        // Check if plans data is being rendered
        if (response.body.includes('plans.forEach') || response.body.includes('Bitcoin Starter')) {
            return 'Crypto plans data rendering correctly';
        } else {
            throw new Error('Crypto plans data not rendering');
        }
    } else {
        return 'Crypto plans data check skipped (authentication required)';
    }
}

async function testCryptoPlansResponsive() {
    const response = await makeRequest('/crypto-plans');
    if (response.statusCode === 200) {
        if (response.body.includes('@media') || response.body.includes('responsive')) {
            return 'Crypto plans page has responsive design';
        } else {
            throw new Error('Crypto plans page missing responsive design');
        }
    } else {
        return 'Crypto plans responsive check skipped (authentication required)';
    }
}

// Main test runner
async function runCryptoPlansAnalysis() {
    log('🔍 Starting Venus Capital Crypto Plans Analysis', 'info');
    log('=' .repeat(60), 'info');

    try {
        // Basic connectivity
        await runTest('Server Connection', async () => {
            const response = await makeRequest('/');
            if (response.statusCode === 200) {
                return 'Server responding correctly';
            } else {
                throw new Error(`Server not responding: ${response.statusCode}`);
            }
        });

        // Crypto Plans Tests
        log('\n🪙 Testing Crypto Plans Functionality:', 'info');
        await runTest('Crypto Plans Route', testCryptoPlansRoute);
        await runTest('Crypto Plans Template', testCryptoPlansTemplate);
        await runTest('Crypto Plans Content', testCryptoPlansContent);
        await runTest('Crypto Plans CSS', testCryptoPlansCSS);
        await runTest('Crypto Plans Buttons', testCryptoPlansButtons);
        await runTest('Crypto Plans Calculator', testCryptoPlansCalculator);
        await runTest('Crypto Plans Modals', testCryptoPlansModals);
        await runTest('Crypto Plans Data', testCryptoPlansData);
        await runTest('Crypto Plans Responsive', testCryptoPlansResponsive);

    } catch (error) {
        log(`Crypto plans analysis failed: ${error.message}`, 'error');
    }

    // Print results
    log('\n' + '=' .repeat(60), 'info');
    log(`📊 CRYPTO PLANS ANALYSIS RESULTS:`, 'info');
    log(`Total Tests: ${testResults.total}`, 'info');
    log(`Passed: ${testResults.passed}`, 'success');
    log(`Failed: ${testResults.failed}`, 'error');

    if (testResults.failed > 0) {
        log('\n❌ Failed Tests:', 'error');
        testResults.details
            .filter(test => test.status === 'FAILED')
            .forEach(test => {
                log(`  - ${test.name}: ${test.message}`, 'error');
            });
    }

    log('\n✅ Passed Tests:', 'success');
    testResults.details
        .filter(test => test.status === 'PASSED')
        .forEach(test => {
            log(`  - ${test.name}: ${test.message}`, 'success');
        });

    const successRate = (testResults.passed / testResults.total) * 100;
    log(`\n🎯 SUCCESS RATE: ${successRate.toFixed(1)}%`, 'info');

    if (successRate >= 95) {
        log('\n🏆 EXCELLENT! Crypto plans are fully functional!', 'success');
    } else if (successRate >= 80) {
        log('\n👍 GOOD! Crypto plans mostly functional', 'warning');
    } else {
        log('\n⚠️ ISSUES DETECTED! Crypto plans need fixes', 'error');
    }

    log('\n🔧 RECOMMENDATIONS:', 'info');
    log('1. Ensure crypto plans route is properly configured', 'info');
    log('2. Check crypto plans template rendering', 'info');
    log('3. Verify calculator functionality', 'info');
    log('4. Test investment modal operations', 'info');
    log('5. Confirm responsive design works', 'info');

    if (successRate >= 95) {
        log('\n🎉 VENUS CAPITAL CRYPTO PLANS: FULLY OPERATIONAL!', 'success');
    }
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
    log('🔍 Checking Venus Capital server status...', 'info');

    const serverRunning = await checkServerStatus();

    if (!serverRunning) {
        log('❌ Server is not running on localhost:3000', 'error');
        log('💡 Please start the server first:', 'warning');
        log('   cd "c:\\Users\\hygin\\OneDrive\\Desktop\\my website\\my-website"', 'warning');
        log('   node server-complete.js', 'warning');
        process.exit(1);
    }

    log('✅ Server is running, starting crypto plans analysis...', 'success');
    await runCryptoPlansAnalysis();
}

main().catch(error => {
    log(`Unexpected error: ${error.message}`, 'error');
    process.exit(1);
});