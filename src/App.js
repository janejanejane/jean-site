import React, { useEffect, useState } from "react";

import { LoadingScreen } from "./components/LoadingScreen";
import { Profile } from "./components/Profile";
import { Introduction } from "./components/Introduction";
import { Work } from "./components/Work";

const resumeJson = "/website-resume.json";

export function App() {
    const [apiData, setApiData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        fetch(resumeJson)
            .then((response) => {
                if (!response.ok) {
                    throw new Error(`Error status: ${response.status}`);
                }

                return response.json();
            })
            .then((data) => {
                setApiData(data);
                setLoading(false);
            })
            .catch((err) => {
                setError(err);
                setLoading(true);
            });
    }, []);

    if (loading) {
        return <LoadingScreen />;
    }

    if (error) {
        return <div>Error: {error.message}</div>;
    }

    return (
        <main className="main">
            <nav className="page-nav" aria-label="Section navigation">
                <a href="#about">About</a>
                <a href="#experience">Experience</a>
                <a href="#contact">Contact</a>
            </nav>

            {apiData && (
                <>
                    <section className="section-card" id="about">
                        <div className="profile-overview">
                            <Profile />
                            <Introduction />
                        </div>
                    </section>

                    <section className="section-card section-card--experience" id="experience">
                        <div className="section-card__header">
                            <p className="section-card__eyebrow">Career snapshot</p>
                            <h2>Experience</h2>
                        </div>
                        <Work resume={apiData} />
                    </section>

                    <section className="section-card section-card--contact" id="contact">
                        <div className="section-card__header">
                            <p className="section-card__eyebrow">Let’s connect</p>
                            <h2>Interested in working together?</h2>
                        </div>
                        <p>I’m always happy to talk through product ideas, front-end delivery, or legacy app challenges.</p>
                        <div className="profile-overview__links">
                            <a href="https://www.linkedin.com/in/jeanambait/" target="_blank" rel="noreferrer">LinkedIn</a>
                            <a href="https://github.com/janejanejane/" target="_blank" rel="noreferrer">GitHub</a>
                        </div>
                    </section>
                </>
            )}
        </main>
    );
}