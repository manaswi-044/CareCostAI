"# CareCostAI" 
Healthcare costs in India are often difficult to predict and manage. Patients and families may lack clear information about treatment costs, suitable healthcare facilities, government schemes, and insurance coverage, making it difficult to make informed and financially sustainable healthcare decisions.

Our project addresses this challenge through an AI-powered Healthcare Cost and Care Navigation Platform that helps users estimate medical expenses, discover suitable healthcare facilities, and identify relevant government schemes and insurance options.

🔗 Interactive Prototype(demo): [CareCostAI](https://carecostai.vercel.app)

## Run locally

Open `start.bat` to serve the app at `http://localhost:8000`, then open
`http://localhost:8000/index.html`. Serving over HTTP is required because the
care finder loads the government hospital directory with `fetch`.

The Find Care screen loads the bundled government directory and can request
nearby hospital listings from OpenStreetMap using the browser's location
permission. Directory listings do not include verified prices or scheme
participation; cost figures remain clearly labeled clinical benchmarks until
they are confirmed by each hospital.
