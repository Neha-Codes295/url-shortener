document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('shortenForm');
    const result = document.getElementById('result');
    const error = document.getElementById('error');
    const loading = document.getElementById('loading');
    const submitBtn = document.getElementById('submitBtn');
    const shortUrlEl = document.getElementById('shortUrl');
    const copyBtn = document.getElementById('copyBtn');

    const API_BASE = window.location.origin;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        result.classList.remove('show');
        error.classList.remove('show');
        loading.classList.add('show');
        submitBtn.disabled = true;

        const formData = {
            originalUrl: document.getElementById('originalUrl').value,
        };

        const customAlias = document.getElementById('customAlias').value;
        if (customAlias) {
            formData.customAlias = customAlias;
        }

        const expiresIn = document.getElementById('expiresIn').value;
        if (expiresIn) {
            formData.expiresIn = parseInt(expiresIn);
        }

        try {
            console.log('Sending request to:', `${API_BASE}/api/urls`);
            console.log('Request data:', formData);

            const response = await fetch(`${API_BASE}/api/urls`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(formData),
            });

            console.log('Response status:', response.status);
            const data = await response.json();
            console.log('Response data:', data);

            if (!response.ok) {
                const errorMsg = data.error || data.message || 'Failed to shorten URL';
                if (data.errors && Array.isArray(data.errors)) {
                    throw new Error(data.errors.map(e => e.message || e).join(', '));
                }
                throw new Error(errorMsg);
            }

            if (!data.data || !data.data.shortUrl) {
                throw new Error('Invalid response from server');
            }

            shortUrlEl.textContent = data.data.shortUrl;
            shortUrlEl.href = data.data.shortUrl;
            
            // Show QR code if available
            const qrContainer = document.getElementById('qrCodeContainer');
            const qrImage = document.getElementById('qrCodeImage');
            if (data.data.qrCode) {
                qrImage.src = data.data.qrCode;
                qrContainer.style.display = 'block';
            } else {
                qrContainer.style.display = 'none';
            }
            
            result.classList.add('show');
        } catch (err) {
            console.error('Error:', err);
            error.textContent = err.message || 'An error occurred. Please check the console for details.';
            error.classList.add('show');
        } finally {
            loading.classList.remove('show');
            submitBtn.disabled = false;
        }
    });

    copyBtn.addEventListener('click', () => {
        const url = shortUrlEl.textContent;
        navigator.clipboard.writeText(url).then(() => {
            copyBtn.textContent = 'Copied!';
            setTimeout(() => {
                copyBtn.textContent = 'Copy to Clipboard';
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy:', err);
        });
    });
});
