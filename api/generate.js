// This file MUST be placed in a folder named 'api'
// So the path is: api/generate.js

export default async function handler(request, response) {
    // We only accept POST requests
    if (request.method !== 'POST') {
        return response.status(405).json({ error: 'Method Not Allowed' });
    }

    try {
        // 1. Get the secret API key from environment variables
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            throw new Error('API key is not configured on the server.');
        }

        // 2. Get the data from the frontend's request
        // --- THIS IS THE FIX ---
        // Vercel's functions use `request.body`, not `request.json()`
        const { imageA, imageB, promptType } = request.body; 
        // --- END OF FIX ---

        if (!imageA || !imageB || !promptType) {
            return response.status(400).json({ error: 'Missing required fields: imageA, imageB, or promptType.' });
        }

        // 3. Define the prompts based on the user's choice
        let userPrompt = '';
        if (promptType === 'hug') {
            userPrompt = `Analyze the first image (person 1) and the second image (person 2). 
            Generate a new, single, photorealistic image where person 1 is warmly and naturally hugging person 2. 
            The two individuals should be the central focus. Create a cohesive scene with a soft, slightly blurred, nostalgic background. 
            Ensure the lighting is consistent across both individuals and the final output looks like a genuine, high-quality photograph.`;
        } else if (promptType === 'portrait') {
            userPrompt = `Analyze the first image (person 1) and the second image (person 2). 
            Generate a new, single, photorealistic image where the two individuals are posing together for a classic, dignified portrait. 
            They should be standing or sitting next to each other. The style should be realistic and well-lit, like a professional studio photo, with a simple, complementary background.
            Ensure the lighting is consistent and the final output looks like a high-quality photograph.`;
        } else {
            return response.status(400).json({ error: 'Invalid promptType.' });
        }

        // 4. Construct the payload for the Google Gemini API
        const payload = {
            contents: [{
                parts: [
                    { text: userPrompt },
                    { inlineData: { mimeType: imageA.type, data: imageA.data } },
                    { inlineData: { mimeType: imageB.type, data: imageB.data } }
                ]
            }],
            generationConfig: {
                responseModalities: ['IMAGE']
            },
        };

        // 5. Call the Google API
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${apiKey}`;
        
        const apiResponse = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!apiResponse.ok) {
            const errorBody = await apiResponse.json();
            console.error('Google API Error:', errorBody);
            throw new Error(`Google API request failed: ${errorBody.error?.message || 'Unknown error'}`);
        }

        const result = await apiResponse.json();
        const base64Data = result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;

        if (!base64Data) {
            console.error('No image data in Google response:', JSON.stringify(result, null, 2));
            throw new Error('The model did not return image data.');
        }

        // 6. Send the successful response back to the frontend
        return response.status(200).json({ base64Data: base64Data });

    } catch (error) {
        console.error('Backend Error:', error.message);
        // Send a generic error message to the frontend
        return response.status(500).json({ error: error.message || 'An internal server error occurred.' });
    }
}

