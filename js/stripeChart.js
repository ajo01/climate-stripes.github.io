class StripeChart {
  /**
   * Class constructor with initial configuration
   * @param {Object}
   */
  constructor(_config, data, selectedCountry, width, height) {
    this.config = {
      parentElement: _config.parentElement,
      containerWidth: width || 1300,
      containerHeight: height || 500,
      margin: {
        top: 50,
        right: 50,
        bottom: 100,
        left: 0,
      },
      stripeDuration: 500, // each stripe's fade
      stripeStagger: 22, // delay between neighbouring stripes
    };
    this.data = data;
    this.selectedCountry = selectedCountry || "Canada";
    this.introPlayed = false;
    this.initVis();
  }

  //  Create SVG area, initialize scales and axes
  initVis() {
    let vis = this;

    vis.width =
      vis.config.containerWidth -
      vis.config.margin.left -
      vis.config.margin.right;
    vis.height =
      vis.config.containerHeight -
      vis.config.margin.top -
      vis.config.margin.bottom;

    vis.svg = d3
      .select(vis.config.parentElement)
      .append("svg")
      .attr("width", vis.config.containerWidth)
      .attr("height", vis.config.containerHeight)
      .attr("id", "bar-chart");

    // create chart
    vis.chart = vis.svg
      .append("g")
      .attr(
        "transform",
        `translate(${vis.config.margin.left},${vis.config.margin.top})`
      );

    // Year labels under the stripes
    vis.xAxisG = vis.chart
      .append("g")
      .attr("transform", `translate(0,${vis.height})`)
      .attr("class", "x-axis");

    // Stripes go in their own group so the hover outline can sit on top
    vis.barsG = vis.chart.append("g");

    // White outline around the hovered stripe
    vis.highlight = vis.chart
      .append("rect")
      .attr("class", "stripe-highlight")
      .attr("y", 0)
      .attr("height", vis.height)
      .style("display", "none");

    // One tooltip element is shared by every chart on the page
    vis.tooltip = d3.select("#tooltip");

    vis.xScale = d3.scaleLinear().domain([1961, 2022]).range([0, vis.width]);

    vis.colorScale = d3
      .scaleDiverging(d3.interpolateRdBu)
      .domain([2.5, 0, -2.5]);

    // No tick lines or axis line: they used to sit behind the stripes, and
    // would show through while the stripes fade in
    vis.xAxis = d3
      .axisBottom(vis.xScale)
      .tickSize(0)
      .ticks(5)
      .tickPadding(20)
      .tickFormat(d3.format("d"));

    vis.chartTitle = vis.chart
      .append("text")
      .attr("x", 0)
      .attr("y", -20)
      .attr("class", "chart-title");

    // Fade the stripes in once, when the chart scrolls into view
    vis.inView = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          vis.inView.disconnect();
          vis.playIntro();
        }
      },
      { threshold: 0.35 }
    );
    vis.inView.observe(vis.svg.node());
  }

  // Prepare data and scales
  updateVis(newSelectedCountry) {
    let vis = this;

    const countryChanged =
      newSelectedCountry && newSelectedCountry !== vis.selectedCountry;
    vis.selectedCountry = newSelectedCountry || vis.selectedCountry;

    vis.selectedCountryData = vis.data.filter(
      (d) => d.Country === vis.selectedCountry
    );
    vis.selectedCountryData = vis.selectedCountryData[0];
    const { country, ...tempData } = vis.selectedCountryData;
    vis.temperatureData = tempData;

    vis.renderVis();

    // Picking another country fades its stripes in again
    if (countryChanged && vis.introPlayed) vis.playIntro();
  }

  //Bind data to visual elements, update axes
  renderVis() {
    let vis = this;

    const yearRange = 2022 - 1961; // 61
    const barWidth = Math.ceil(vis.width / yearRange);

    const temperatureEntries = Object.entries(vis.temperatureData);
    temperatureEntries.pop();

    vis.bar = vis.barsG
      .selectAll(".bar")
      .data(temperatureEntries)
      // Hidden until playIntro
      .join((enter) => enter.append("rect").attr("opacity", 0))
      .attr("class", `bar`)
      .attr("x", (d, i) => {
        return vis.xScale(1961 + i);
      })
      .attr("y", 0)
      .attr("width", barWidth)
      .attr("height", vis.height)
      .attr("fill", (d, i) => {
        const tempValue = d[1];
        return vis.colorScale(tempValue);
      })
      .on("mouseover", (event, d) => vis.showTooltip(event, d, barWidth))
      .on("mousemove", (event) => vis.moveTooltip(event));

    // Hide the tooltip once the pointer leaves all the stripes
    vis.barsG.on("mouseleave", () => vis.hideTooltip());

    vis.chart.select(".chart-title").text(vis.selectedCountry);

    vis.xAxisG.call(vis.xAxis).call((g) => g.select(".domain").remove());
  }

  // Fade the stripes in one after another, left to right
  playIntro() {
    let vis = this;
    vis.introPlayed = true;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const { stripeDuration, stripeStagger } = vis.config;

    vis.bar
      .interrupt()
      .attr("opacity", reduceMotion ? 1 : 0)
      .transition()
      .delay((d, i) => (reduceMotion ? 0 : i * stripeStagger))
      .duration(reduceMotion ? 0 : stripeDuration)
      .ease(d3.easeCubicOut)
      .attr("opacity", 1);
  }

  // Show the hovered year's temperature change, and outline its stripe
  showTooltip(event, d, barWidth) {
    let vis = this;
    const [year, tempValue] = d;
    const change = +tempValue;
    const sign = change > 0 ? "+" : "";

    vis.highlight
      .attr("x", vis.xScale(+year))
      .attr("width", barWidth)
      .style("display", null);

    vis.tooltip.style("display", "block").html("");
    vis.tooltip
      .append("div")
      .attr("class", "tooltip-title")
      .text(`${vis.selectedCountry}, ${year}`);
    vis.tooltip.append("div").text(`${sign}${change.toFixed(2)} °C`);
    vis.moveTooltip(event);
  }

  moveTooltip(event) {
    this.tooltip
      .style("left", `${event.pageX + 12}px`)
      .style("top", `${event.pageY - 48}px`);
  }

  hideTooltip() {
    this.highlight.style("display", "none");
    this.tooltip.style("display", "none");
  }
}
