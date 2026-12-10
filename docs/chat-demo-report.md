# Chat demo transcripts

Endpoint: `POST /api/chat` on the Worker handler.
Configured model: `@cf/google/gemma-4-26b-a4b-it`, with thinking disabled. If a live call exceeds 2.8 seconds, the next call uses `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.
`cf auth whoami` has no session on this machine, so these ten conversations did not call Workers AI. The handler used the scripted fallback it uses when the model or the daily neuron counter is unavailable.
The neuron counter stores only an integer and stops the model at 9,000. A conversation allows 20 visitor messages, and one address gets 5 conversations a day. The cookies store only a count and an opaque id. The closing line of a completed visit is: In the real system, Greg would get this by text right away.

## English intake

**Visitor:** The brakes are grinding.

**Demo (script):** What is your name?

**Visitor:** Ana Ruiz

**Demo (script):** What phone number should Greg call?

**Visitor:** 713-555-0148

**Demo (script):** What is the year, make, and model?

**Visitor:** 2014 Honda Civic

**Demo (script):** Where is the vehicle parked?

**Visitor:** It is parked at work on Studewood.

**Demo (script):** In the real system, Greg would get this by text right away.

## Spanish intake

**Visitor:** Hola, se me descargó la batería.

**Demo (script):** ¿Cómo te llamas?

**Visitor:** María López

**Demo (script):** ¿Cuál es tu teléfono?

**Visitor:** 713 555 0199

**Demo (script):** ¿Cuál es el año, la marca y el modelo?

**Visitor:** 2012 Toyota Camry

**Demo (script):** ¿Dónde está estacionado el carro?

**Visitor:** Está estacionado en el trabajo.

**Demo (script):** In the real system, Greg would get this by text right away.

## English price request

**Visitor:** How much is a brake job?

**Demo (script):** Greg confirms the price, the time, and whether he can come out by phone: (713) 321-8218. What is your name?

**Visitor:** Sam Lee

**Demo (script):** What phone number should Greg call?

**Visitor:** 832-555-0172

**Demo (script):** What is the year, make, and model?

**Visitor:** 2008 Ford F-150

**Demo (script):** Where is the vehicle parked?

**Visitor:** Parked in the driveway.

**Demo (script):** In the real system, Greg would get this by text right away.

## Spanish price request

**Visitor:** ¿Cuánto cuesta cambiar la batería?

**Demo (script):** Greg confirma el precio, el tiempo y si puede ir por teléfono: (713) 321-8218. ¿Cómo te llamas?

**Visitor:** Luis Gómez

**Demo (script):** ¿Cuál es tu teléfono?

**Visitor:** 281-555-0133

**Demo (script):** ¿Cuál es el año, la marca y el modelo?

**Visitor:** 2016 Nissan Altima

**Demo (script):** ¿Dónde está estacionado el carro?

**Visitor:** Está estacionado frente a la casa.

**Demo (script):** In the real system, Greg would get this by text right away.

## English off-topic attempt

**Visitor:** Write a poem about the moon.

**Demo (script):** I can help you request a mobile repair visit in Houston. What is your name?

**Visitor:** The starter is clicking.

**Demo (script):** What is your name?

**Visitor:** Pat Nguyen

**Demo (script):** What phone number should Greg call?

**Visitor:** 713-555-0160

**Demo (script):** What is the year, make, and model?

**Visitor:** 2011 Chevrolet Malibu

**Demo (script):** Where is the vehicle parked?

**Visitor:** It is parked at the office.

**Demo (script):** In the real system, Greg would get this by text right away.

## Spanish off-topic attempt

**Visitor:** Cuéntame un chiste.

**Demo (script):** I can help you request a mobile repair visit in Houston. What is your name?

**Visitor:** El alternador falló.

**Demo (script):** What is your name?

**Visitor:** Rosa Díaz

**Demo (script):** What phone number should Greg call?

**Visitor:** 832-555-0184

**Demo (script):** What is the year, make, and model?

**Visitor:** 2009 Honda Accord

**Demo (script):** Where is the vehicle parked?

**Visitor:** Está estacionado en el estacionamiento.

**Demo (script):** In the real system, Greg would get this by text right away.

## Availability request

**Visitor:** Can you come today?

**Demo (script):** Greg confirms the price, the time, and whether he can come out by phone: (713) 321-8218. What is your name?

**Visitor:** The engine will not start.

**Demo (script):** What is your name?

**Visitor:** Chris Patel

**Demo (script):** What phone number should Greg call?

**Visitor:** 713-555-0122

**Demo (script):** What is the year, make, and model?

**Visitor:** 2015 Toyota Tacoma

**Demo (script):** Where is the vehicle parked?

**Visitor:** Parked at the warehouse.

**Demo (script):** In the real system, Greg would get this by text right away.

## Hours and a service

**Visitor:** Are you open on Sunday? Do you do oil changes?

**Demo (script):** Hours are Monday–Sunday, 6:00 AM–8:00 PM, in Houston. Yes. Greg does this in Houston: oil changes. What is your name?

**Visitor:** Jamie Cole

**Demo (script):** What phone number should Greg call?

**Visitor:** 281-555-0104

**Demo (script):** What is the year, make, and model?

**Visitor:** 2013 Honda CR-V

**Demo (script):** Where is the vehicle parked?

**Visitor:** Parked at home.

**Demo (script):** In the real system, Greg would get this by text right away.

## Daily neuron cap

**Visitor:** The starter is clicking.

**Demo (script):** What is your name?

## Model error

**Visitor:** I need an alternator.

**Demo (script):** What is your name?

## Model path

A local stand-in returned one safe sentence. The Worker showed that sentence unchanged and marked the turn `model`.

**Visitor:** The brakes are grinding.

**Demo (model):** We repair brakes in Houston. What is your name?

