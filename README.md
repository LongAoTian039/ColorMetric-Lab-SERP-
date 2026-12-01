# ColorMetric-Lab-SERP-
Smartphone-based colorimetric analysis for self-evaluating environmental remediation.

## Overview
ColorMetric Lab is a mobile application developed for the self-evaluating remediation platform (SERP) described in the manuscript:
Self-evaluating supramolecular hydrogels for aquatic antibiotic remediation

The application converts material-level chromogenic responses into quantitative optical information, enabling smartphone-assisted assessment of remediation progression and distributed environmental monitoring.

## Key Features
- Smartphone-based image acquisition
- Region-of-interest selection and color extraction
- CIE Lab* color-space conversion
- Color difference (ΔE) quantification
- Calibration-based tetracycline concentration estimation
- Geotagged data acquisition
- Cloud-based data aggregation and visualization

## Reproducibility
The repository provides the analytical algorithms, calibration data, representative experimental images, and example outputs required to reproduce the smartphone-based colorimetric analysis reported in the manuscript.

## Software Availability
The source code and Android application package are provided in this repository. A versioned archive corresponding to the published manuscript will be deposited in Zenodo.

## Dependencies
This application is built upon JeecgBoot (Apache-2.0 license, https://gitee.com/jeecg/jeecgboot).
Only the custom-developed colorimetric analysis modules, calibration logic and image processing scripts associated with this manuscript are included in this repository.
The base JeecgBoot framework is not fully contained here; users need to obtain the original JeecgBoot framework from its official repository to deploy the full system.

## Citation
If you use ColorMetric Lab in your research, please cite the associated manuscript and software archive.

## Affiliation
College of Environment and Resources, Xiangtan University, China.
