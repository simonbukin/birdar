- we get a hydration error, this seems related to rendering without clusters, specifically for notable species
```
Encountered two children with the same key, `notable-oaktit-2026-02-28 08:14`. Keys should be unique so that components maintain their identity across updates. Non-unique keys may cause children to be duplicated and/or omitted — the behavior is unsupported and could change in a future version.
components/map.tsx (185:9) @ <unknown>


  183 |       {/* Notable bird markers with pulse */}
  184 |       {notableBirds.map((feature) => (
> 185 |         <Marker
      |         ^
  186 |           key={`notable-${feature.properties.speciesCode}-${feature.properties.obsDt}`}
  187 |           longitude={feature.geometry.coordinates[0]}
  188 |           latitude={feature.geometry.coordinates[1]}
```

- it seems like individual observations are clustered within a single point, which makes it look like there aren't actually that many birds being seen at a time, even if one point has ~15 observations in it. It's also not possible to clkeanly see all observations at that point. Ideally we have a little pagination setup in the popup to page through these.

- the sidebar pullout covers up the branding, and generally looks quite sloppy. it should cleanly fold out of the side, and appear as a rounded element under the Birdar title with a little offset. like this:
[birdar 250 birds nearby]
<spacing>
[recent sightnings]
<spacing>
<bottom of page>
- we should also make sure that it's clear that the bird are text is clickable. perhaps we have a clock icon there that shows this more cleanly? also, make sure to ease to opening / close.
- we should also save the current position in the recency list so opening it saves your spot.
- the bird log should also not have a rare badge and  a colored pip, it should just have a pip. the relative time should in line, and not ovweflow. we need clear setup for now allowing overflow or misalignmnet.

- we need to make the rare bird spotting a little bit less ugly, the pulse is too dark and distracting. SF has a lot of rare birds, meaning that it's a little overwhelming. 

- disable tanstack query devtools for now. 
- we should render a dark / light mode toggle in the top right of the page and support saving user preferences. default to their current OS settings.

- the "spotted at" time should be relative (eg spotted 3 hours ago) and the location should be copyable, ideally, so you can open in Google Maps with a lat / lon set.